using System.Globalization;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;

namespace VisitorManagement.Api;

public sealed class ApiException(int status, string message) : Exception(message)
{
    public int Status { get; } = status;
}

public static class J
{
    public static string S(this JsonNode? node, string key) => node?[key]?.ToString() ?? "";
    public static bool B(this JsonNode? node, string key) => bool.TryParse(node.S(key), out var value) && value;
    public static int I(this JsonNode? node, string key) => int.TryParse(node.S(key), out var value) ? value : 0;
    public static JsonArray A(this JsonNode? node, string key) => node?[key] as JsonArray ?? new JsonArray();
    public static JsonObject O(this JsonNode? node, string key) => node?[key] as JsonObject ?? new JsonObject();
    public static JsonObject Obj(object? value) => JsonSerializer.SerializeToNode(value)!.AsObject();
    public static JsonNode? Copy(this JsonNode? node) => node?.DeepClone();
    public static IEnumerable<JsonObject> Items(this JsonArray array) => array.OfType<JsonObject>();
    public static JsonArray Array(IEnumerable<JsonNode?> nodes) => new(nodes.Select(node => node.Copy()).ToArray());
}

public sealed partial class VmsService(SqlStore store)
{
    public static readonly JsonObject[] Users =
    [
        J.Obj(new { id = "role-host", name = "Host/Requester", role = "HOST_REQUESTER" }),
        J.Obj(new { id = "role-export-control", name = "Export Control", role = "EXPORT_CONTROL" }),
        J.Obj(new { id = "role-security-reception", name = "Security/Reception", role = "RECEPTION" })
    ];
    private static readonly TimeZoneInfo Ist = TimeZoneInfo.CreateCustomTimeZone("IST", TimeSpan.FromMinutes(330), "IST", "IST");
    private static readonly HashSet<string> IdTypes = ["Driver's License", "Passport", "Voter ID", "Aadhaar Card", "PAN Card", "Other Government Issued ID"];
    private static readonly HashSet<string> PurposeTypes = ["Technical", "Non-Technical", "Others"];
    private static readonly HashSet<string> Requestable = ["firstName", "middleName", "lastName", "designation", "citizenship", "companyName", "companyAddress", "officeCity", "officeCountry", "phoneCountry", "telephone", "email", "idType", "otherIdType", "assets"];
    private static readonly Dictionary<string, string> FieldLabels = new()
    {
        ["firstName"]="First Name", ["middleName"]="Middle Name", ["lastName"]="Last Name", ["designation"]="Designation/Position Held",
        ["citizenship"]="Citizenship", ["companyName"]="Full Name of Visitor Company", ["companyAddress"]="Company Address",
        ["officeCity"]="Company City", ["officeCountry"]="Company Country", ["phoneCountry"]="Phone Country Code",
        ["telephone"]="Phone Number", ["email"]="Email Address", ["idType"]="ID Type", ["otherIdType"]="Government-Issued ID Type", ["assets"]="Declared Assets"
    };
    private static readonly Dictionary<string,int[]> SpecialPhoneLengths = new()
    {
        ["Australia"]=[9], ["Austria"]=Enumerable.Range(4,10).ToArray(), ["Bangladesh"]=[10], ["Belgium"]=[8,9],
        ["Brazil"]=[10,11], ["Canada"]=[10], ["China"]=Enumerable.Range(7,6).ToArray(), ["Denmark"]=[8],
        ["Finland"]=Enumerable.Range(5,8).ToArray(), ["France"]=[9], ["Germany"]=Enumerable.Range(4,10).ToArray(),
        ["Hong Kong"]=[8], ["India"]=[10], ["Indonesia"]=Enumerable.Range(7,6).ToArray(), ["Ireland"]=Enumerable.Range(7,3).ToArray(),
        ["Israel"]=[8,9], ["Italy"]=Enumerable.Range(6,6).ToArray(), ["Japan"]=[9,10], ["Malaysia"]=Enumerable.Range(7,4).ToArray(),
        ["Mexico"]=[10], ["Netherlands"]=[9], ["New Zealand"]=Enumerable.Range(8,3).ToArray(), ["Norway"]=[8],
        ["Pakistan"]=[10], ["Philippines"]=[10], ["Poland"]=[9], ["Portugal"]=[9], ["Qatar"]=[8],
        ["Saudi Arabia"]=[9], ["Singapore"]=[8], ["South Africa"]=[9], ["Korea, South"]=Enumerable.Range(8,3).ToArray(),
        ["Spain"]=[9], ["Sri Lanka"]=[9], ["Sweden"]=Enumerable.Range(7,4).ToArray(), ["Switzerland"]=[9],
        ["Taiwan"]=[9], ["Thailand"]=[8,9], ["Türkiye"]=[10], ["United Arab Emirates"]=[8,9],
        ["United Kingdom"]=Enumerable.Range(7,4).ToArray(), ["United States"]=[10]
    };
    private static readonly JsonArray Countries = JsonNode.Parse(File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "countries.json")))!.AsArray();
    private static readonly Dictionary<string,string> DialCodes = Countries.Items().ToDictionary(c => c.S("name"), c => c.S("dial"));
    public static object ClientCountries => Countries.Items().Select(c => new { name=c.S("name"), dial=c.S("dial"), lengths=PhoneLengths(c.S("name")) }).ToArray();
    private static int[] PhoneLengths(string country) => SpecialPhoneLengths.TryGetValue(country, out var lengths) ? lengths : Enumerable.Range(6, 10 - DialCodes[country].Length).ToArray();

    public static JsonObject? User(string? id) => Users.FirstOrDefault(u => u.S("id") == id);
    public static JsonObject RequireUser(JsonObject? user, params string[] roles)
    {
        if (user is null) throw new ApiException(401, "Sign in is required.");
        if (roles.Length > 0 && !roles.Contains(user.S("role"))) throw new ApiException(403, "Your role cannot perform this action.");
        return user;
    }
    private static void RequireOwner(JsonObject request, JsonObject user)
    {
        RequireUser(user, "HOST_REQUESTER");
        if (request.S("requesterId") != user.S("id")) throw new ApiException(403, "Only the requester can change this request.");
    }
    private static string NewId(string prefix) => $"{prefix}-{Guid.NewGuid():N}"[..(prefix.Length+13)];
    private static string Now() => DateTimeOffset.UtcNow.ToString("yyyy-MM-ddTHH:mm:ssZ", CultureInfo.InvariantCulture);
    private static DateTimeOffset IstNow() => TimeZoneInfo.ConvertTime(DateTimeOffset.UtcNow, Ist);
    private static string FullName(JsonNode form) => string.Join(' ', new[]{form.S("firstName"),form.S("middleName"),form.S("lastName")}.Where(s=>!string.IsNullOrWhiteSpace(s)));
    private static JsonObject MakeDay(DateTimeOffset start, DateTimeOffset end, DateOnly date) => J.Obj(new
    {
        id=NewId("day"), visitDate=date.ToString("yyyy-MM-dd"),
        expectedArrivalTime=date==DateOnly.FromDateTime(start.DateTime)?start.ToString("HH:mm"):"00:00",
        expectedDepartureTime=date==DateOnly.FromDateTime(end.DateTime)?end.ToString("HH:mm"):"23:59"
    });
    private static (JsonArray days,string start,string end) VisitWindow(JsonObject payload)
    {
        var format="yyyy-MM-dd HH:mm";
        if (!DateTime.TryParseExact(payload.S("startDate")+" "+payload.S("startTime"),format,CultureInfo.InvariantCulture,DateTimeStyles.None,out var startDate)
            || !DateTime.TryParseExact(payload.S("endDate")+" "+payload.S("endTime"),format,CultureInfo.InvariantCulture,DateTimeStyles.None,out var endDate))
            throw new ApiException(400,"Select valid start and end dates and times.");
        var start=new DateTimeOffset(startDate,TimeSpan.FromMinutes(330));
        var end=new DateTimeOffset(endDate,TimeSpan.FromMinutes(330));
        if(start<=IstNow()) throw new ApiException(400,"The visit start must be in the future.");
        if(end<=start) throw new ApiException(400,"The visit end must be after the visit start.");
        if(end-start>TimeSpan.FromDays(365)) throw new ApiException(400,"A visit cannot span more than 365 days.");
        var days=new JsonArray();
        for(var day=DateOnly.FromDateTime(start.DateTime);day<=DateOnly.FromDateTime(end.DateTime);day=day.AddDays(1)) days.Add(MakeDay(start,end,day));
        return(days,start.ToString("yyyy-MM-ddTHH:mm:sszzz"),end.ToString("yyyy-MM-ddTHH:mm:sszzz"));
    }
    private static JsonObject MakeReception(string formId, JsonObject day) => J.Obj(new
    {
        id=NewId("visit"), visitorFormId=formId, visitDayId=day.S("id"), status="UPCOMING", actualArrivalTime=(string?)null,
        actualDepartureTime=(string?)null, badge="", badgeType="", badgeReturnedAt=(string?)null, holdReason="",
        identityStatus="PENDING", identityHoldReason="", assetsStatus="PENDING", assetsHoldReason="", verificationRemarks=""
    });
    private static JsonObject MakeForm(string requestId,int sequence) => J.Obj(new
    {
        id=NewId("form"), visitorRequestId=requestId, status="DRAFT", firstName="", middleName="", lastName="", fullName="",
        citizenship="", designation="", companyName="", companyAddress="", officeCity="", officeCountry="", phoneCountry="",
        phoneDialCode="", telephone="", email="", idType="", otherIdType="", assets=Array.Empty<object>(),
        screeningResult=(object?)null, receptionRecords=Array.Empty<object>(), versions=Array.Empty<object>(), ecDecision="",
        idClassification="", ecDecisionReason="", ecDecisionAt=(string?)null, sequence
    });
    private static void ResetReception(JsonObject request)
    {
        foreach(var form in request.A("visitorForms").Items()) form["receptionRecords"]=J.Array(request.A("visitDays").Items().Select(day=>MakeReception(form.S("id"),day)));
    }
    private static void Audit(JsonObject request,string action,string details)
    {
        request.A("auditHistory").Insert(0,J.Obj(new {id=NewId("audit"),action,details,createdAt=Now()}));
        request["updatedAt"]=Now();
    }

    public async Task<JsonObject> CreateAsync(JsonObject payload,JsonObject user)
    {
        RequireUser(user,"HOST_REQUESTER");
        var type=payload.S("visitorType");
        if(type is not ("Internal" or "External")) throw new ApiException(400,"Visitor type must be Internal or External.");
        if(payload["numberOfVisitors"] is not JsonValue countValue || !countValue.TryGetValue<int>(out var count) || count<1 || count>20)
            throw new ApiException(400,"Number of visitors must be between 1 and 20.");
        if(new[]{"visitingSite","visitPurposeType","purpose","mainHostName"}.Any(key=>string.IsNullOrWhiteSpace(payload.S(key))))
            throw new ApiException(400,"Complete all required request fields.");
        if(payload.S("visitingSite") is not ("Bengaluru" or "Delhi")) throw new ApiException(400,"Site/facility must be Bengaluru or Delhi.");
        if(!PurposeTypes.Contains(payload.S("visitPurposeType"))) throw new ApiException(400,"Select a valid purpose of visit.");
        if(payload.B("faculty")&&payload.B("gtr")) throw new ApiException(400,"Select no more than one contractor classification.");
        var (days,start,end)=VisitWindow(payload);
        foreach(var previous in await store.LoadAllAsync())
        {
            if(previous.S("currentStatus") is "CANCELLED" or "REJECTED" or "VISIT_PROCESS_COMPLETED") continue;
            if(previous.S("requesterId")==user.S("id") && previous.S("visitorType")==type && previous.S("visitingSite")==payload.S("visitingSite")
                && previous.I("numberOfVisitors")==count && previous.S("visitPurposeType")==payload.S("visitPurposeType")
                && previous.S("purpose").Equals(payload.S("purpose").Trim(),StringComparison.OrdinalIgnoreCase)
                && previous.S("mainHostName").Equals(payload.S("mainHostName").Trim(),StringComparison.OrdinalIgnoreCase)
                && previous.S("visitStart")==start && previous.S("visitEnd")==end)
                throw new ApiException(409,$"An identical active request already exists as {previous.S("requestNumber")}.");
        }
        var year=IstNow().Year;
        var sequence=await store.NextSequenceAsync(year);
        var id=NewId("request");
        var now=Now();
        var request=J.Obj(new
        {
            id,requestNumber=$"V-{year}-{sequence}",requesterId=user.S("id"),mainHostId=user.S("id"),
            mainHostName=payload.S("mainHostName").Trim(),hostDepartment=payload.S("hostDepartment").Trim(),
            escortingHostId="",escortingHostName=payload.S("escortingHostName").Trim(),visitorType=type,
            faculty=type=="External"&&payload.B("faculty"),gtr=type=="External"&&payload.B("gtr"),
            visitingSite=payload.S("visitingSite").Trim(),numberOfVisitors=count,purpose=payload.S("purpose").Trim(),
            areasToVisit=payload.S("areasToVisit").Trim(),visitPurposeType=payload.S("visitPurposeType").Trim(),
            idClassification="",currentStatus="DRAFT",createdAt=now,updatedAt=now,submittedAt=(string?)null,
            approvedAt=(string?)null,rejectedAt=(string?)null,rejectionReason="",cancellationReason="",visitorForms=Array.Empty<object>(),
            visitStart=start,visitEnd=end,visitDays=days,screeningRemarks=Array.Empty<object>(),ecReviews=Array.Empty<object>(),
            comments=Array.Empty<object>(),informationRequests=Array.Empty<object>(),scheduleChanges=Array.Empty<object>(),auditHistory=Array.Empty<object>()
        });
        request["visitorForms"]=J.Array(Enumerable.Range(1,count).Select(i=>MakeForm(id,i)));
        ResetReception(request);
        Audit(request,"REQUEST_CREATED",$"Visitor request created with {count} visitor form{(count==1?"":"s")}.");
        await store.SaveAsync(request);
        return Detail(request,false,false);
    }
}
