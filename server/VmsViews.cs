using System.Text.Json.Nodes;

namespace VisitorManagement.Api;

public sealed partial class VmsService
{
    private static List<(JsonObject request,JsonObject form,JsonObject day,JsonObject record)> ReceptionEntries(IEnumerable<JsonObject> requests)
    {
        var entries=new List<(JsonObject,JsonObject,JsonObject,JsonObject)>();
        foreach(var request in requests)
        {
            var days=request.A("visitDays").Items().ToDictionary(d=>d.S("id"));
            foreach(var form in request.A("visitorForms").Items())
                foreach(var record in form.A("receptionRecords").Items())
                    if(days.TryGetValue(record.S("visitDayId"),out var day))entries.Add((request,form,day,record));
        }
        return entries;
    }
    public static JsonObject ListItem(JsonObject request)
    {
        var forms=request.A("visitorForms").Items().ToList();
        var days=request.A("visitDays").Items().ToList();
        var entries=ReceptionEntries([request]);
        var names=forms.Select(f=>string.IsNullOrEmpty(f.S("fullName"))?"Visitor Details Pending":f.S("fullName")).ToArray();
        var companies=forms.Select(f=>f.S("companyName")).Where(s=>s!="").Distinct().ToArray();
        var today=IstNow().ToString("yyyy-MM-dd");
        return J.Obj(new
        {
            id=request.S("id"),requestNumber=request.S("requestNumber"),visitorName=forms.Count==1?names[0]:"",
            companyName=forms.Count==1&&companies.Length>0?companies[0]:"",visitorCount=forms.Count,visitorNames=names,companyNames=companies,
            visitors=forms.Select(f=>new{id=f.S("id"),fullName=string.IsNullOrEmpty(f.S("fullName"))?$"Visitor {f.I("sequence")}":f.S("fullName"),
                companyName=f.S("companyName"),citizenship=f.S("citizenship"),idType=f.S("idType")=="Other Government Issued ID"?f.S("otherIdType"):f.S("idType"),
                formStatus=f.S("status"),screeningDecision=f.S("ecDecision"),assetCount=f.A("assets").Count}).ToArray(),
            completedVisitorForms=forms.Count(f=>f.S("status")=="SUBMITTED"),currentStatus=request.S("currentStatus"),
            submittedToExportControl=SubmittedToEc(request),createdAt=request.S("createdAt"),
            visitDate=days.Count>0?days[0].S("visitDate"):"",visitEndDate=days.Count>0?days[^1].S("visitDate"):"",
            hostName=request.S("mainHostName"),hostDepartment=request.S("hostDepartment"),currentStage=request.S("currentStatus"),
            lastUpdated=request.S("updatedAt"),requesterId=request.S("requesterId"),
            hasToday=entries.Any(e=>e.day.S("visitDate")==today),hasCheckedIn=entries.Any(e=>e.record.S("status")=="CHECKED_IN"),
            hasCheckedOut=entries.Any(e=>e.record.S("status")=="COMPLETED"),hasNoShow=entries.Any(e=>e.record.S("status")=="NO_SHOW"),
            hasReceptionRejection=entries.Any(e=>e.record.S("status")=="ENTRY_REJECTED")
        });
    }
    public static JsonObject Detail(JsonObject request,bool includeScreening,bool receptionView)
    {
        var forms=request.A("visitorForms").Items().ToList();
        var visitors=new JsonArray();var assets=new JsonArray();var versions=new JsonArray();
        foreach(var form in forms)
        {
            foreach(var asset in form.A("assets"))assets.Add(asset.Copy());
            var pdf=form["screeningResult"]?.DeepClone() as JsonObject;
            pdf?.Remove("content");
            var phone=string.IsNullOrEmpty(form.S("telephone"))?"":(string.IsNullOrEmpty(form.S("phoneDialCode"))?"":$"+{form.S("phoneDialCode")} ")+form.S("telephone");
            visitors.Add(J.Obj(new
            {
                id=form.S("id"),sequence=form.I("sequence"),status=form.S("status"),fullName=string.IsNullOrEmpty(form.S("fullName"))?"Visitor Details Pending":form.S("fullName"),
                firstName=form.S("firstName"),middleName=form.S("middleName"),lastName=form.S("lastName"),companyName=form.S("companyName"),
                companyAddress=form.S("companyAddress"),officeCity=form.S("officeCity"),officeCountry=form.S("officeCountry"),
                citizenship=form.S("citizenship"),designation=form.S("designation"),email=form.S("email"),phone,phoneCountry=form.S("phoneCountry"),
                phoneDialCode=form.S("phoneDialCode"),telephone=form.S("telephone"),idType=form.S("idType"),otherIdType=form.S("otherIdType"),
                ecDecision=form.S("ecDecision"),idClassification=form.S("idClassification"),ecDecisionReason=form.S("ecDecisionReason"),
                ecDecisionAt=form["ecDecisionAt"].Copy(),visitorType=request.S("visitorType"),personType=PersonType(request,form),badgeType=BadgeType(request,form),
                assets=form.A("assets"),receptionRecords=form.A("receptionRecords"),screeningResult=receptionView?null:pdf
            }));
            if(!receptionView)
                foreach(var version in form.A("versions").Items())
                {
                    var snapshot=version.O("snapshot");
                    versions.Add(J.Obj(new
                    {
                        id=version.S("id"),visitorFormId=form.S("id"),version=version.I("version"),fullName=snapshot.S("fullName"),
                        citizenship=snapshot.S("citizenship"),company=snapshot.S("companyName"),designation=snapshot.S("designation"),
                        idType=snapshot.S("idType"),assets=snapshot.A("assets").ToJsonString(),createdAt=version.S("createdAt")
                    }));
                }
        }
        var compactForms=J.Array(forms.Select(form=>
        {
            var pdf=form["screeningResult"]?.DeepClone() as JsonObject;pdf?.Remove("content");
            return J.Obj(new{id=form.S("id"),status=form.S("status"),fullName=form.S("fullName"),ecDecision=form.S("ecDecision"),
                idClassification=form.S("idClassification"),personType=PersonType(request,form),badgeType=BadgeType(request,form),
                ecDecisionReason=form.S("ecDecisionReason"),receptionRecords=form.A("receptionRecords"),screeningResult=receptionView?null:pdf});
        }));
        return J.Obj(new
        {
            id=request.S("id"),requestNumber=request.S("requestNumber"),requesterId=request.S("requesterId"),visitorType=request.S("visitorType"),
            visitorCount=forms.Count,visitors,purpose=request.S("purpose"),areasToVisit=request.S("areasToVisit"),visitingSite=request.S("visitingSite"),
            visitStart=request.S("visitStart"),visitEnd=request.S("visitEnd"),visitPurposeType=request.S("visitPurposeType"),
            mainHostName=request.S("mainHostName"),hostDepartment=request.S("hostDepartment"),escortingHostName=request.S("escortingHostName"),
            faculty=request.B("faculty"),gtr=request.B("gtr"),idClassification=request.S("idClassification"),currentStatus=request.S("currentStatus"),
            submittedToExportControl=SubmittedToEc(request),cancellationReason=request.S("cancellationReason"),visitorFormIds=forms.Select(f=>f.S("id")).ToArray(),
            visitorForms=compactForms,formVersions=versions,visitDays=request.A("visitDays"),assets,auditHistory=request.A("auditHistory"),
            screeningRemarks=includeScreening?request.A("screeningRemarks"):new JsonArray(),ecReviews=request.A("ecReviews"),
            comments=request.A("comments"),informationRequests=request.A("informationRequests"),scheduleChanges=request.A("scheduleChanges"),
            previousRequests=Array.Empty<object>(),previousVisitDays=Array.Empty<object>()
        });
    }
    public async Task<JsonObject> DashboardAsync(JsonObject user)
    {
        var requests=await store.LoadAllAsync();
        if(user.S("role")=="HOST_REQUESTER")requests=requests.Where(r=>r.S("requesterId")==user.S("id")).ToList();
        var entries=ReceptionEntries(requests);var today=IstNow().ToString("yyyy-MM-dd");
        var pending=new[]{"VISITOR_FORM_PENDING","VISITOR_FORM_SUBMITTED","HOST_REVIEW","PENDING_EC_REVIEW","PENDING_DOCUMENTATION","DOCUMENTATION_SUBMITTED","EC_RE_REVIEW_REQUIRED"};
        static int UniqueCount(IEnumerable<(JsonObject request,JsonObject form,JsonObject day,JsonObject record)> rows)
            => rows.Select(e=>e.request.S("id")+"|"+e.form.S("id")).Distinct().Count();
        return J.Obj(new
        {
            totalRequests=requests.Sum(r=>r.A("visitorForms").Count),pendingActions=requests.Count(r=>pending.Contains(r.S("currentStatus"))),
            todaysVisits=UniqueCount(entries.Where(e=>e.day.S("visitDate")==today)),
            currentlyInside=UniqueCount(entries.Where(e=>e.record.S("status")=="CHECKED_IN")),
            upcomingVisits=UniqueCount(entries.Where(e=>string.CompareOrdinal(e.day.S("visitDate"),today)>0&&e.record.S("status")=="UPCOMING")),
            noShows=UniqueCount(entries.Where(e=>e.record.S("status")=="NO_SHOW")),
            pendingEcReviews=requests.Count(r=>new[]{"PENDING_EC_REVIEW","DOCUMENTATION_SUBMITTED","EC_RE_REVIEW_REQUIRED"}.Contains(r.S("currentStatus"))),
            pendingDocumentation=requests.Count(r=>r.S("currentStatus")=="PENDING_DOCUMENTATION"),
            approved=requests.Count(r=>r.S("currentStatus") is "APPROVED" or "PARTIALLY_APPROVED"),
            checkedOut=UniqueCount(entries.Where(e=>e.record.S("status")=="COMPLETED")),
            recentRequests=requests.OrderByDescending(r=>r.S("createdAt")).Take(10).Select(ListItem).ToArray()
        });
    }
    public async Task<JsonObject> EcDashboardAsync()
    {
        var requests=await store.LoadAllAsync();
        var pending=requests.Where(r=>new[]{"PENDING_EC_REVIEW","DOCUMENTATION_SUBMITTED","EC_RE_REVIEW_REQUIRED"}.Contains(r.S("currentStatus"))).ToList();
        var docs=requests.Where(r=>r.S("currentStatus")=="PENDING_DOCUMENTATION").ToList();
        return J.Obj(new
        {
            pendingEcReviews=pending.Count,pendingDocumentation=docs.Count,
            receptionRejections=ReceptionEntries(requests).Where(e=>e.record.S("status")=="ENTRY_REJECTED").Select(e=>e.request.S("id")).Distinct().Count(),
            approved=requests.Count(r=>r.S("currentStatus") is "APPROVED" or "PARTIALLY_APPROVED"),
            rejected=requests.Count(r=>r.S("currentStatus")=="REJECTED"),
            visitorHistory=requests.Count(r=>new[]{"APPROVED","PARTIALLY_APPROVED","REJECTED","CANCELLED","VISIT_PROCESS_COMPLETED"}.Contains(r.S("currentStatus"))),
            pendingEcReviewsItems=pending.Select(ListItem).ToArray(),pendingDocumentationItems=docs.Select(ListItem).ToArray()
        });
    }
    public async Task<JsonObject> ReceptionDashboardAsync()
    {
        var today=IstNow().ToString("yyyy-MM-dd");var items=new List<JsonObject>();
        var requests=(await store.LoadAllAsync()).Where(r=>r.S("currentStatus") is "APPROVED" or "PARTIALLY_APPROVED" or "VISIT_PROCESS_COMPLETED");
        foreach(var request in requests)
        {
            var days=request.A("visitDays").Items().ToDictionary(d=>d.S("id"));
            var allDays=request.A("visitDays").Items().ToList();
            foreach(var form in request.A("visitorForms").Items().Where(f=>f.S("ecDecision")=="APPROVED"))
            {
                var dated=form.A("receptionRecords").Items().Where(r=>days.ContainsKey(r.S("visitDayId"))).Select(r=>(day:days[r.S("visitDayId")],record:r)).ToList();
                var todayEntry=dated.FirstOrDefault(e=>e.day.S("visitDate")==today);
                var active=dated.FirstOrDefault(e=>e.record.S("status")=="CHECKED_IN");
                var selected=active.day is not null?active:todayEntry;
                if(selected.day is null)continue;
                var(day,record)=selected;
                items.Add(J.Obj(new
                {
                    id=record.S("id"),visitDayId=day.S("id"),visitorFormId=form.S("id"),visitDate=day.S("visitDate"),scheduledToday=todayEntry.day is not null,
                    visitStartDate=allDays.Count>0?allDays[0].S("visitDate"):"",visitEndDate=allDays.Count>0?allDays[^1].S("visitDate"):"",
                    status=record.S("status"),requestId=request.S("id"),requestNumber=request.S("requestNumber"),
                    visitorName=string.IsNullOrEmpty(form.S("fullName"))?"Visitor Details Pending":form.S("fullName"),company=form.S("companyName"),
                    mainHost=request.S("mainHostName"),escort=string.IsNullOrEmpty(request.S("escortingHostName"))?null:request.S("escortingHostName"),
                    faculty=request.B("faculty"),gtr=request.B("gtr"),idClassification=form.S("idClassification"),personType=PersonType(request,form),
                    badgeType=string.IsNullOrEmpty(record.S("badgeType"))?BadgeType(request,form):record.S("badgeType"),
                    approvalStatus=request.S("currentStatus"),screeningStatus=form.S("ecDecision"),
                    idType=form.S("idType")=="Other Government Issued ID"?form.S("otherIdType"):form.S("idType"),
                    badge=string.IsNullOrEmpty(record.S("badge"))?null:record.S("badge"),identityStatus=record.S("identityStatus"),
                    identityHoldReason=record.S("identityHoldReason"),assetsStatus=record.S("assetsStatus"),assetsHoldReason=record.S("assetsHoldReason"),
                    verificationRemarks=record.S("verificationRemarks"),assets=form.A("assets")
                }));
            }
        }
        return J.Obj(new
        {
            todaysVisitors=items.Count(i=>i.B("scheduledToday")),expected=items.Count(i=>new[]{"UPCOMING","VERIFICATION_IN_PROGRESS","RECEPTION_VERIFICATION"}.Contains(i.S("status"))),
            rejected=items.Count(i=>i.S("status")=="ENTRY_REJECTED"),currentlyInside=items.Count(i=>i.S("status")=="CHECKED_IN"),
            checkedOut=items.Count(i=>i.S("status")=="COMPLETED"),noShow=items.Count(i=>i.S("status")=="NO_SHOW"),items
        });
    }
}
