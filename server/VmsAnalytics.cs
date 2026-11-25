using System.IO.Compression;
using System.Security;
using System.Text;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Http;

namespace VisitorManagement.Api;

public sealed partial class VmsService
{
    private static readonly (string label,string key)[] AnalyticsColumns=
    [
        ("Request","requestNumber"),("Visitor","visitor"),("Company","company"),("Site","site"),("Host","host"),
        ("Host Department","hostDepartment"),("Person Type","personType"),("Visit Range","visitRange"),
        ("Request Status","status"),("Screening Decision","screeningDecision"),("Reception Status","receptionStatus"),
        ("Identity Status","identityStatus"),("Asset Status","assetsStatus"),("Asset Details","assetSummary"),
        ("Badge Type","badgeType"),("Badge ID","badgeId"),("Verification Remarks","verificationRemarks"),("Created","createdAt")
    ];
    private async Task<JsonObject> AnalyticsDataAsync(string? requesterId)
    {
        var statuses=new JsonObject();var rows=new JsonArray();var requests=await store.LoadAllAsync();
        if(!string.IsNullOrEmpty(requesterId))requests=requests.Where(r=>r.S("requesterId")==requesterId).ToList();
        foreach(var request in requests)
        {
            var days=request.A("visitDays").Items().ToList();
            foreach(var form in request.A("visitorForms").Items())
            {
                var status=request.S("currentStatus");statuses[status]=(statuses[status]?.GetValue<int>()??0)+1;
                var records=form.A("receptionRecords").Items().ToDictionary(r=>r.S("visitDayId"));
                var summary=string.Join("; ",form.A("assets").Items().Select(a=>$"{a.S("assetType")}: {a.S("serialNumber")}"));
                foreach(var day in days)
                {
                    records.TryGetValue(day.S("id"),out var record);
                    rows.Add(J.Obj(new
                    {
                        requestId=request.S("id"),visitorFormId=form.S("id"),visitDayId=day.S("id"),requestNumber=request.S("requestNumber"),
                        visitor=form.S("fullName"),company=form.S("companyName"),visitDate=day.S("visitDate"),
                        requestVisitStartDate=days.Count>0?days[0].S("visitDate"):"",requestVisitEndDate=days.Count>0?days[^1].S("visitDate"):"",
                        site=request.S("visitingSite"),host=request.S("mainHostName"),hostDepartment=request.S("hostDepartment"),status,
                        screeningDecision=form.S("ecDecision"),tag=form.S("idClassification"),personType=PersonType(request,form),
                        receptionStatus=record is null?"UPCOMING":record.S("status"),identityStatus=record is null?"PENDING":record.S("identityStatus"),
                        assetsStatus=record is null?"PENDING":record.S("assetsStatus"),assetCount=form.A("assets").Count,assetSummary=summary,
                        badgeType=record is null||string.IsNullOrEmpty(record.S("badgeType"))?BadgeType(request,form):record.S("badgeType"),
                        badgeId=record?.S("badge")??"",verificationRemarks=record?.S("verificationRemarks")??"",createdAt=request.S("createdAt")
                    }));
                }
            }
        }
        return J.Obj(new{totalRequests=requests.Sum(r=>r.A("visitorForms").Count),byStatus=statuses,rows});
    }
    public Task<JsonObject> AnalyticsAsync(JsonObject user)=>AnalyticsDataAsync(user.S("role")=="HOST_REQUESTER"?user.S("id"):null);
    private static int AnalyticsPriority(JsonObject row,string today)
    {
        if(row.S("receptionStatus")=="CHECKED_IN")return 500;
        if(row.S("visitDate")==today)return 400;
        if(row.S("receptionStatus") is "COMPLETED" or "NO_SHOW" or "ENTRY_REJECTED")return 300;
        if(row.S("receptionStatus")=="RECEPTION_VERIFICATION")return 200;
        return 100;
    }
    private async Task<List<JsonObject>> FilteredAnalyticsAsync(IQueryCollection query,JsonObject user)
    {
        var data=await AnalyticsAsync(user);var rows=data.A("rows").Items().ToList();
        if(query["history"]=="1")rows=rows.Where(r=>new[]{"APPROVED","PARTIALLY_APPROVED","REJECTED","CANCELLED","VISIT_PROCESS_COMPLETED"}.Contains(r.S("status"))).ToList();
        var exact=new Dictionary<string,string>{{"date","visitDate"},{"status","status"},{"screening","screeningDecision"},{"reception","receptionStatus"},{"identity","identityStatus"},{"site","site"},{"personType","personType"}};
        foreach(var(key,field)in exact)
        {
            var value=query[key].ToString().Trim();
            if(value!="")rows=rows.Where(r=>r.S(field)==value).ToList();
        }
        var assets=query["assets"].ToString().Trim();
        rows=assets switch
        {
            "DECLARED"=>rows.Where(r=>r.I("assetCount")>0).ToList(),
            "NONE"=>rows.Where(r=>r.I("assetCount")==0).ToList(),
            "VERIFIED"=>rows.Where(r=>r.I("assetCount")>0&&r.S("assetsStatus")=="APPROVED").ToList(),
            "REJECTED"=>rows.Where(r=>r.S("assetsStatus")=="REJECTED").ToList(),
            _=>rows
        };
        var search=query["q"].ToString().Trim();
        if(search!="")rows=rows.Where(r=>new[]{"requestNumber","visitor","company","host","hostDepartment","badgeId","assetSummary"}.Any(field=>r.S(field).Contains(search,StringComparison.OrdinalIgnoreCase))).ToList();
        var today=IstNow().ToString("yyyy-MM-dd");var groups=new Dictionary<(string,string),JsonObject>();
        foreach(var row in rows.OrderBy(r=>r.S("visitDate")))
        {
            var key=(row.S("requestId"),row.S("visitorFormId"));
            var priority=AnalyticsPriority(row,today);
            groups.TryGetValue(key,out var current);
            var currentPriority=current is null?-1:AnalyticsPriority(current,today);
            if(current is null||priority>currentPriority||priority==currentPriority&&priority>=300&&string.CompareOrdinal(row.S("visitDate"),current.S("visitDate"))>0)
            {
                var candidate=(JsonObject)row.DeepClone();
                var start=row.S("requestVisitStartDate");var end=row.S("requestVisitEndDate");
                candidate["visitStartDate"]=start;candidate["visitEndDate"]=end;candidate["visitRange"]=start==end?start:$"{start} – {end}";
                groups[key]=candidate;
            }
        }
        return groups.Values.ToList();
    }
    private static string FormulaSafe(string value)=>value.Length>0&&"=+-@\t\r".Contains(value[0])?"'"+value:value;
    private static string CsvCell(string value)=>value.IndexOfAny([',','"','\r','\n'])>=0?"\""+value.Replace("\"","\"\"")+"\"":value;
    public async Task<byte[]> CsvAsync(IQueryCollection query,JsonObject user)
    {
        var output=new StringBuilder();
        output.Append(string.Join(',',AnalyticsColumns.Select(c=>CsvCell(c.label)))).Append("\r\n");
        foreach(var row in await FilteredAnalyticsAsync(query,user))output.Append(string.Join(',',AnalyticsColumns.Select(c=>CsvCell(FormulaSafe(row.S(c.key)))))).Append("\r\n");
        return [0xEF,0xBB,0xBF,..Encoding.UTF8.GetBytes(output.ToString())];
    }
    private static string ColumnName(int number)
    {
        var letters="";while(number>0){number--;letters=(char)('A'+number%26)+letters;number/=26;}return letters;
    }
    public async Task<byte[]> XlsxAsync(IQueryCollection query,JsonObject user)
    {
        var rows=new List<string[]>{AnalyticsColumns.Select(c=>c.label).ToArray()};
        rows.AddRange((await FilteredAnalyticsAsync(query,user)).Select(row=>AnalyticsColumns.Select(c=>row.S(c.key)).ToArray()));
        var sheetRows=new StringBuilder();
        for(var i=0;i<rows.Count;i++)
        {
            sheetRows.Append($"<row r=\"{i+1}\">");
            for(var j=0;j<rows[i].Length;j++)sheetRows.Append($"<c r=\"{ColumnName(j+1)}{i+1}\" t=\"inlineStr\"{(i==0?" s=\"1\"":"")}><is><t>{SecurityElement.Escape(rows[i][j])}</t></is></c>");
            sheetRows.Append("</row>");
        }
        var files=new Dictionary<string,string>
        {
            ["[Content_Types].xml"]="<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?><Types xmlns=\"http://schemas.openxmlformats.org/package/2006/content-types\"><Default Extension=\"rels\" ContentType=\"application/vnd.openxmlformats-package.relationships+xml\"/><Default Extension=\"xml\" ContentType=\"application/xml\"/><Override PartName=\"/xl/workbook.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml\"/><Override PartName=\"/xl/worksheets/sheet1.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml\"/><Override PartName=\"/xl/styles.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml\"/></Types>",
            ["_rels/.rels"]="<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?><Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\"><Relationship Id=\"rId1\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument\" Target=\"xl/workbook.xml\"/></Relationships>",
            ["xl/workbook.xml"]="<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?><workbook xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\" xmlns:r=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships\"><sheets><sheet name=\"Visitor Analytics\" sheetId=\"1\" r:id=\"rId1\"/></sheets></workbook>",
            ["xl/_rels/workbook.xml.rels"]="<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?><Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\"><Relationship Id=\"rId1\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet\" Target=\"worksheets/sheet1.xml\"/><Relationship Id=\"rId2\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles\" Target=\"styles.xml\"/></Relationships>",
            ["xl/styles.xml"]="<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?><styleSheet xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\"><fonts count=\"2\"><font><sz val=\"11\"/><name val=\"Arial\"/></font><font><b/><sz val=\"11\"/><color rgb=\"FFFFFFFF\"/><name val=\"Arial\"/></font></fonts><fills count=\"3\"><fill><patternFill patternType=\"none\"/></fill><fill><patternFill patternType=\"gray125\"/></fill><fill><patternFill patternType=\"solid\"><fgColor rgb=\"FF10069F\"/><bgColor indexed=\"64\"/></patternFill></fill></fills><borders count=\"1\"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count=\"1\"><xf numFmtId=\"0\" fontId=\"0\" fillId=\"0\" borderId=\"0\"/></cellStyleXfs><cellXfs count=\"2\"><xf numFmtId=\"0\" fontId=\"0\" fillId=\"0\" borderId=\"0\" xfId=\"0\"/><xf numFmtId=\"0\" fontId=\"1\" fillId=\"2\" borderId=\"0\" xfId=\"0\" applyFont=\"1\" applyFill=\"1\"/></cellXfs></styleSheet>",
            ["xl/worksheets/sheet1.xml"]=$"<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?><worksheet xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\"><cols><col min=\"1\" max=\"{AnalyticsColumns.Length}\" width=\"24\" customWidth=\"1\"/></cols><sheetData>{sheetRows}</sheetData><autoFilter ref=\"A1:{ColumnName(AnalyticsColumns.Length)}{rows.Count}\"/></worksheet>"
        };
        using var output=new MemoryStream();
        using(var zip=new ZipArchive(output,ZipArchiveMode.Create,true))
            foreach(var(file,content)in files)
            {
                using var writer=new StreamWriter(zip.CreateEntry(file,CompressionLevel.Optimal).Open(),new UTF8Encoding(false));
                writer.Write(content);
            }
        return output.ToArray();
    }
}
