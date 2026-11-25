using System.Text.Json.Nodes;
using System.Text.RegularExpressions;

namespace VisitorManagement.Api;

public sealed partial class VmsService
{
    private async Task<(JsonObject request,JsonObject form)> FindFormAsync(string id)
    {
        foreach(var request in await store.LoadAllAsync())
            foreach(var form in request.A("visitorForms").Items())
                if(form.S("id")==id) return(request,form);
        throw new ApiException(404,"Visitor form was not found.");
    }
    private static bool SubmittedToEc(JsonObject request) =>
        new[]{"PENDING_EC_REVIEW","PENDING_DOCUMENTATION","DOCUMENTATION_SUBMITTED","EC_RE_REVIEW_REQUIRED","APPROVED","PARTIALLY_APPROVED","REJECTED","CANCELLED","VISIT_PROCESS_COMPLETED"}.Contains(request.S("currentStatus"))
        || request.A("auditHistory").Items().Any(item=>item.S("action")=="SEND_TO_EC");
    private static bool FormEditable(JsonObject request,JsonObject form)
    {
        var initial=!SubmittedToEc(request)&&new[]{"DRAFT","VISITOR_FORM_PENDING","VISITOR_FORM_SUBMITTED","HOST_REVIEW"}.Contains(request.S("currentStatus"));
        var revision=request.S("currentStatus")=="PENDING_DOCUMENTATION"&&form.S("status")=="REVISION_REQUIRED";
        return initial||revision;
    }
    public async Task<JsonObject> EditableFormAsync(string id,JsonObject user)
    {
        var (request,form)=await FindFormAsync(id);
        RequireOwner(request,user);
        if(!FormEditable(request,form)) throw new ApiException(409,"Visitor details are locked unless Export Control requests more information.");
        var result=(JsonObject)form.DeepClone();
        if(result.O("screeningResult").Count>0) result.O("screeningResult").Remove("content");
        result["requestNumber"]=request.S("requestNumber");
        result["visitorType"]=request.S("visitorType");
        result["requestedFields"]=J.Array(request.A("informationRequests").Items()
            .Where(info=>info.S("status")=="PENDING"&&info.S("visitorFormId")==id)
            .SelectMany(info=>info.A("fields")).Select(f=>f!.ToString()).Distinct().Select(f=>(JsonNode?)JsonValue.Create(f)));
        return result;
    }
    private static void ValidateForm(JsonObject payload)
    {
        var required=new[]{"firstName","lastName","designation","companyName","companyAddress","officeCity","officeCountry","phoneCountry","telephone","idType"};
        if(required.Any(key=>string.IsNullOrWhiteSpace(payload.S(key)))) throw new ApiException(400,"Complete all required visitor fields.");
        if(payload.S("firstName").Trim().Length<2) throw new ApiException(400,"First Name must contain at least two characters.");
        if(payload.S("lastName").Trim().Length<2) throw new ApiException(400,"Last Name must contain at least two characters.");
        if(!DialCodes.ContainsKey(payload.S("citizenship").Trim())) throw new ApiException(400,"Select a valid citizenship.");
        if(!DialCodes.ContainsKey(payload.S("officeCountry").Trim())) throw new ApiException(400,"Select a valid company country.");
        var country=payload.S("phoneCountry").Trim();
        if(!DialCodes.ContainsKey(country)) throw new ApiException(400,"Select a valid phone country code.");
        var phone=payload.S("telephone").Trim();
        if(!Regex.IsMatch(phone,@"^[0-9]+$")) throw new ApiException(400,"Phone number must contain digits only.");
        var lengths=PhoneLengths(country);
        if(!lengths.Contains(phone.Length))
        {
            var requirement=lengths.Length==1?$"exactly {lengths[0]} digits":lengths.SequenceEqual(Enumerable.Range(lengths[0],lengths[^1]-lengths[0]+1))
                ?$"between {lengths[0]} and {lengths[^1]} digits":string.Join(", ",lengths[..^1])+$", or {lengths[^1]} digits";
            throw new ApiException(400,$"Phone number must contain {requirement} for {country}.");
        }
        if(!IdTypes.Contains(payload.S("idType"))) throw new ApiException(400,"Select a valid identity document type.");
        if(payload.S("idType")=="Other Government Issued ID"&&string.IsNullOrWhiteSpace(payload.S("otherIdType")))
            throw new ApiException(400,"Enter the government-issued identity document type.");
        if(payload["assets"] is not null and not JsonArray) throw new ApiException(400,"Assets must be supplied as a list.");
        var serials=new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach(var asset in payload.A("assets").Items())
        {
            if(string.IsNullOrWhiteSpace(asset.S("assetType"))) throw new ApiException(400,"Every declared asset requires an asset type.");
            if(string.IsNullOrWhiteSpace(asset.S("serialNumber"))) throw new ApiException(400,"Every declared asset requires a serial number for Security verification.");
            if(!serials.Add(asset.S("serialNumber").Trim())) throw new ApiException(400,"Each declared asset must have a unique serial number.");
        }
    }
    private static JsonArray SimpleAssets(JsonArray assets) => J.Array(assets.Items().Select(a=>J.Obj(new {assetType=a.S("assetType"),description=a.S("description"),serialNumber=a.S("serialNumber")})));
    public async Task<JsonObject> SubmitFormAsync(string id,JsonObject payload,JsonObject user)
    {
        var (request,form)=await FindFormAsync(id);
        RequireOwner(request,user);
        if(!FormEditable(request,form)) throw new ApiException(409,"Visitor details are locked unless Export Control requests more information.");
        ValidateForm(payload);
        var fields=new[]{"firstName","middleName","lastName","citizenship","designation","companyName","companyAddress","officeCity","officeCountry","phoneCountry","telephone","email","idType","otherIdType"};
        var candidate=new JsonObject();
        foreach(var key in fields) candidate[key]=payload.S(key).Trim();
        candidate["fullName"]=FullName(candidate);
        candidate["phoneDialCode"]=DialCodes[candidate.S("phoneCountry")];
        var assets=new JsonArray();
        foreach(var asset in payload.A("assets").Items()) assets.Add(J.Obj(new
        {
            id=string.IsNullOrWhiteSpace(asset.S("id"))?NewId("asset"):asset.S("id"),
            assetType=asset.S("assetType").Trim(),description=asset.S("description").Trim(),
            serialNumber=asset.S("serialNumber").Trim(),verificationStatus="NotVerified"
        }));
        var snapshot=(JsonObject)candidate.DeepClone();
        snapshot["assets"]=assets.DeepClone();
        var pending=request.A("informationRequests").Items().Where(info=>info.S("status")=="PENDING"&&info.S("visitorFormId")==id).ToList();
        var unchanged=new List<string>();
        foreach(var info in pending)
            foreach(var field in info.A("fields").Select(n=>n!.ToString()))
            {
                JsonNode? before=info.O("originalValues")[field];
                JsonNode? after=snapshot[field];
                if(field=="assets") { before=SimpleAssets(before as JsonArray ?? new()); after=SimpleAssets(after as JsonArray ?? new()); }
                if(JsonNode.DeepEquals(before,after)) unchanged.Add(FieldLabels[field]);
            }
        if(unchanged.Count>0) throw new ApiException(400,$"Update the requested fields before submitting: {string.Join(", ",unchanged.Distinct())}.");
        if(form.A("versions").Count>0)
        {
            var previous=form.A("versions")[^1]!.O("snapshot");
            var same=fields.Append("fullName").Append("phoneDialCode").All(key=>previous.S(key)==snapshot.S(key));
            if(same&&JsonNode.DeepEquals(SimpleAssets(previous.A("assets")),SimpleAssets(assets)))
                throw new ApiException(409,"This version has already been submitted.");
        }
        foreach(var other in request.A("visitorForms").Items())
        {
            if(other.S("id")==id||string.IsNullOrEmpty(other.S("fullName"))) continue;
            var samePhone=other.S("phoneCountry")==candidate.S("phoneCountry")&&other.S("telephone")==candidate.S("telephone");
            var samePerson=other.S("fullName").Equals(candidate.S("fullName"),StringComparison.OrdinalIgnoreCase)
                &&other.S("companyName").Equals(candidate.S("companyName"),StringComparison.OrdinalIgnoreCase);
            if(samePhone||samePerson) throw new ApiException(409,"This visitor is already included in the request.");
        }
        foreach(var pair in candidate) form[pair.Key]=pair.Value.Copy();
        form["assets"]=assets;
        form["status"]="SUBMITTED";
        form.A("versions").Add(J.Obj(new {id=NewId("version"),version=form.A("versions").Count+1,createdAt=Now(),snapshot}));
        if(request.S("currentStatus") is "PENDING_DOCUMENTATION" or "DOCUMENTATION_SUBMITTED")
        {
            foreach(var info in pending)
            {
                info["status"]="RESOLVED";info["respondedAt"]=Now();
                var changes=new JsonArray();
                foreach(var field in info.A("fields").Select(n=>n!.ToString()))
                {
                    var before=info.O("originalValues")[field];var after=snapshot[field];
                    if(!JsonNode.DeepEquals(before,after)) changes.Add(J.Obj(new {field=FieldLabels[field],before,after}));
                }
                info["changes"]=changes;
            }
            request["currentStatus"]=request.A("informationRequests").Items().Any(info=>info.S("status")=="PENDING")?"PENDING_DOCUMENTATION":"DOCUMENTATION_SUBMITTED";
            Audit(request,"ADDITIONAL_INFORMATION_SUBMITTED",$"Visitor: {form.S("fullName")}. Form version {form.A("versions").Count} submitted.");
        }
        else
        {
            request["currentStatus"]=request.A("visitorForms").Items().All(f=>f.S("status")=="SUBMITTED")?"VISITOR_FORM_SUBMITTED":"VISITOR_FORM_PENDING";
            Audit(request,"VISITOR_FORM_SUBMITTED",$"Visitor: {form.S("fullName")}. Visitor {form.I("sequence")} submitted their form.");
        }
        await store.SaveAsync(request);
        return Detail(request,false,false);
    }
    public async Task<JsonObject> UploadScreeningAsync(string id,byte[] content,JsonObject user)
    {
        var (request,form)=await FindFormAsync(id);RequireOwner(request,user);
        if(request.S("visitorType")!="External") throw new ApiException(409,"Denied Party Screening is skipped for internal visitors.");
        if(!FormEditable(request,form)) throw new ApiException(409,"The screening attachment is locked unless Export Control requests more information.");
        if(content.Length is 0 or >10485760) throw new ApiException(400,"The PDF must be between 1 byte and 10 MB.");
        if(content.Length<5||System.Text.Encoding.ASCII.GetString(content,0,5)!="%PDF-") throw new ApiException(400,"Denied Party Screening Results must be a valid PDF.");
        var metadata=J.Obj(new{fileName="Denied Party Screening Results.pdf",contentType="application/pdf",fileSize=content.Length,content=Convert.ToBase64String(content),uploadedBy=user.S("name"),uploadedAt=Now()});
        form["screeningResult"]=metadata;
        Audit(request,"SCREENING_RESULT_ATTACHED",$"{user.S("name")}: Denied Party Screening Results PDF attached for Visitor {form.I("sequence")}.");
        await store.SaveAsync(request);
        metadata.Remove("content");
        return metadata;
    }
    public async Task<byte[]> ScreeningBytesAsync(string id,JsonObject user)
    {
        var (request,form)=await FindFormAsync(id);
        if(request.S("visitorType")!="External") throw new ApiException(404,"Denied Party Screening is not required for internal visitors.");
        if(user.S("role")=="HOST_REQUESTER"&&request.S("requesterId")!=user.S("id")) throw new ApiException(403,"Only the requester can access this PDF.");
        RequireUser(user,"HOST_REQUESTER","EXPORT_CONTROL");
        if(form["screeningResult"] is null) throw new ApiException(404,"Denied Party Screening Results were not attached.");
        return Convert.FromBase64String(form.O("screeningResult").S("content"));
    }
}
