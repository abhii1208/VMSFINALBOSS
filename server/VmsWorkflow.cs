using System.Text.Json.Nodes;

namespace VisitorManagement.Api;

public sealed partial class VmsService
{
    private static readonly Dictionary<string,string> ActionRoles=new()
    {
        ["host-review"]="HOST_REQUESTER",["send-to-ec"]="HOST_REQUESTER",["reschedule"]="HOST_REQUESTER",["cancel"]="HOST_REQUESTER",
        ["ec-add-remark"]="EXPORT_CONTROL",["ec-approve"]="EXPORT_CONTROL",["ec-reject"]="EXPORT_CONTROL",["ec-request-documents"]="EXPORT_CONTROL",
        ["verify-entry"]="RECEPTION",["check-in"]="RECEPTION",["check-out"]="RECEPTION",["no-show"]="RECEPTION"
    };
    private static readonly Dictionary<string,string[]> ActionStates=new()
    {
        ["host-review"]=["VISITOR_FORM_SUBMITTED"],["send-to-ec"]=["HOST_REVIEW"],
        ["reschedule"]=["DRAFT","VISITOR_FORM_PENDING","VISITOR_FORM_SUBMITTED","HOST_REVIEW","APPROVED","PARTIALLY_APPROVED"],
        ["cancel"]=["DRAFT","VISITOR_FORM_PENDING","VISITOR_FORM_SUBMITTED","HOST_REVIEW","APPROVED","PARTIALLY_APPROVED"],
        ["ec-approve"]=["PENDING_EC_REVIEW","DOCUMENTATION_SUBMITTED","EC_RE_REVIEW_REQUIRED"],
        ["ec-reject"]=["PENDING_EC_REVIEW","DOCUMENTATION_SUBMITTED","EC_RE_REVIEW_REQUIRED"],
        ["ec-request-documents"]=["PENDING_EC_REVIEW","DOCUMENTATION_SUBMITTED","EC_RE_REVIEW_REQUIRED"],
        ["verify-entry"]=["APPROVED","PARTIALLY_APPROVED"],["check-in"]=["APPROVED","PARTIALLY_APPROVED"],
        ["check-out"]=["APPROVED","PARTIALLY_APPROVED"],["no-show"]=["APPROVED","PARTIALLY_APPROVED"]
    };
    private static readonly Dictionary<string,string> ActionLabels=new()
    {
        ["host-review"]="Host review saved",["send-to-ec"]="Sent to Export Control",["reschedule"]="Visit rescheduled",
        ["cancel"]="Request cancelled",["ec-add-remark"]="Screening remark added",["ec-approve"]="Selected visitors approved",
        ["ec-reject"]="Selected visitors rejected",["ec-request-documents"]="Additional information requested",
        ["verify-entry"]="Entry verification completed",["check-in"]="Visitor checked in",["check-out"]="Visitor checked out",
        ["no-show"]="Visitor marked as a no-show"
    };
    private static string PersonType(JsonObject request,JsonObject form) => form.S("idClassification")=="Vendor"?"Vendor":request.B("gtr")?"GTRE":request.S("visitorType")=="Internal"?"Internal Visitor":"External Visitor";
    private static string BadgeType(JsonObject request,JsonObject form) => PersonType(request,form) switch {"Vendor"=>"Orange-Vendors","GTRE"=>"Red-GTRE",_=>"Red-Visitor"};
    private static List<JsonObject> AllRecords(JsonObject request) => request.A("visitorForms").Items().SelectMany(f=>f.A("receptionRecords").Items()).ToList();
    private static List<JsonObject> SelectedEcForms(JsonObject request,JsonObject payload)
    {
        var ids=payload["visitorFormIds"] is JsonArray array?array.Select(n=>n?.ToString()??"").Where(s=>s!="").Distinct().ToList():
            string.IsNullOrWhiteSpace(payload.S("visitorFormId"))?new List<string>():new List<string>{payload.S("visitorFormId")};
        if(ids.Count==0) throw new ApiException(400,"Select at least one visitor.");
        var forms=request.A("visitorForms").Items().Where(f=>ids.Contains(f.S("id"))).ToList();
        if(forms.Count!=ids.Count) throw new ApiException(400,"Select valid visitors from this request.");
        return forms;
    }
    private static (JsonObject form,JsonObject day,JsonObject record) SelectedVisit(JsonObject request,JsonObject payload)
    {
        var form=request.A("visitorForms").Items().FirstOrDefault(f=>f.S("id")==payload.S("visitorFormId"))
            ?? throw new ApiException(400,"Select a valid visitor.");
        var day=request.A("visitDays").Items().FirstOrDefault(d=>d.S("id")==payload.S("visitDayId"))
            ?? throw new ApiException(400,"Select a valid visit day.");
        var record=form.A("receptionRecords").Items().FirstOrDefault(r=>r.S("visitDayId")==day.S("id"))
            ?? throw new ApiException(400,"The selected visitor is not scheduled for that day.");
        return(form,day,record);
    }
    private static void UpdateScreeningStatus(JsonObject request,string now)
    {
        var forms=request.A("visitorForms").Items().ToList();
        var decisions=forms.Select(f=>f.S("ecDecision")).ToList();
        var approved=forms.Where(f=>f.S("ecDecision")=="APPROVED").ToList();
        if(decisions.Any(string.IsNullOrEmpty)) request["currentStatus"]="PENDING_EC_REVIEW";
        else if(decisions.All(s=>s=="REJECTED")) { request["currentStatus"]="REJECTED";request["rejectedAt"]=now;request["approvedAt"]=null; }
        else if(decisions.All(s=>s=="APPROVED")) { request["currentStatus"]="APPROVED";request["approvedAt"]=now;request["rejectedAt"]=null; }
        else { request["currentStatus"]="PARTIALLY_APPROVED";request["approvedAt"]=now;request["rejectedAt"]=null; }
        var tags=approved.Select(f=>f.S("idClassification")).Where(s=>s!="").Distinct().ToList();
        request["idClassification"]=tags.Count==1&&approved.Count==forms.Count?tags[0]:"";
    }
    public async Task<JsonObject> ActionAsync(string id,JsonObject payload,JsonObject user)
    {
        var request=await store.FindAsync(id)??throw new ApiException(404,"Visitor request was not found.");
        var action=payload.S("action").Trim().ToLowerInvariant();
        if(!ActionRoles.TryGetValue(action,out var role)) throw new ApiException(400,"Unknown workflow action.");
        RequireUser(user,role);
        if(role=="HOST_REQUESTER"&&request.S("requesterId")!=user.S("id")) throw new ApiException(403,"Only the requester can change this request.");
        if(ActionStates.TryGetValue(action,out var states)&&!states.Contains(request.S("currentStatus")))
            throw new ApiException(409,"This action is not available at the request's current stage.");
        var status=request.S("currentStatus");var now=Now();var context="";
        switch(action)
        {
            case "host-review":request["currentStatus"]="HOST_REVIEW";break;
            case "send-to-ec":request["currentStatus"]="PENDING_EC_REVIEW";request["submittedAt"]=now;break;
            case "reschedule":
            {
                var processed=new[]{"VERIFICATION_IN_PROGRESS","RECEPTION_VERIFICATION","ENTRY_REJECTED","CHECKED_IN","COMPLETED","NO_SHOW"};
                if(AllRecords(request).Any(r=>processed.Contains(r.S("status")))) throw new ApiException(409,"A request cannot be rescheduled after reception processing begins.");
                var(days,start,end)=VisitWindow(payload);
                if(start==request.S("visitStart")&&end==request.S("visitEnd")) throw new ApiException(409,"Select a different visit window.");
                var reason=payload.S("reason").Trim();
                context=$"Previous window: {request.S("visitStart")} to {request.S("visitEnd")}. New window: {start} to {end}."+(reason==""?"":$" Reason: {reason}.");
                request.A("scheduleChanges").Insert(0,J.Obj(new{id=NewId("schedule"),oldStart=request.S("visitStart"),oldEnd=request.S("visitEnd"),newStart=start,newEnd=end,reason,changedBy=user.S("name"),changedAt=now}));
                request["visitDays"]=days;request["visitStart"]=start;request["visitEnd"]=end;
                ResetReception(request);
                if(new[]{"PENDING_EC_REVIEW","PENDING_DOCUMENTATION","DOCUMENTATION_SUBMITTED","EC_RE_REVIEW_REQUIRED","APPROVED","PARTIALLY_APPROVED"}.Contains(status))
                {
                    request["currentStatus"]=status=="PENDING_DOCUMENTATION"?"PENDING_DOCUMENTATION":"HOST_REVIEW";
                    request["submittedAt"]=null;request["approvedAt"]=null;request["idClassification"]="";
                    foreach(var form in request.A("visitorForms").Items()) {form["ecDecision"]="";form["idClassification"]="";form["ecDecisionReason"]="";form["ecDecisionAt"]=null;}
                }
                break;
            }
            case "cancel":
            {
                if(AllRecords(request).Any(r=>r.S("status") is "CHECKED_IN" or "COMPLETED")) throw new ApiException(409,"A visit that has started cannot be cancelled.");
                var reason=payload.S("reason").Trim();
                if(reason=="") throw new ApiException(400,"A cancellation reason is required.");
                context=$"Reason: {reason}.";request["currentStatus"]="CANCELLED";request["cancellationReason"]=reason;
                foreach(var record in AllRecords(request)){record["status"]="CANCELLED";record["badge"]="";record["badgeType"]="";}
                break;
            }
            case "ec-add-remark":
            {
                var form=request.A("visitorForms").Items().FirstOrDefault(f=>f.S("id")==payload.S("visitorFormId"))??throw new ApiException(400,"Select a valid visitor.");
                var remark=payload.S("remark").Trim();
                if(remark=="") throw new ApiException(400,"Enter a screening remark.");
                if(request.A("screeningRemarks").Items().Any(r=>r.S("visitorFormId")==form.S("id")&&r.S("remark").Equals(remark,StringComparison.OrdinalIgnoreCase)))
                    throw new ApiException(409,"This screening remark has already been added.");
                request.A("screeningRemarks").Insert(0,J.Obj(new{id=NewId("remark"),visitorFormId=form.S("id"),visitorName=string.IsNullOrEmpty(form.S("fullName"))?$"Visitor {form.I("sequence")}":form.S("fullName"),remark,createdBy=user.S("name"),createdAt=now}));
                break;
            }
            case "ec-request-documents":
            {
                var form=request.A("visitorForms").Items().FirstOrDefault(f=>f.S("id")==payload.S("visitorFormId"))??throw new ApiException(400,"Select a valid visitor.");
                if(payload["fields"] is not JsonArray fieldArray) throw new ApiException(400,"Select the information that must be updated.");
                var fields=fieldArray.Select(n=>n?.ToString()??"").Distinct().ToList();
                if(fields.Count==0||fields.Any(f=>!Requestable.Contains(f))) throw new ApiException(400,"Select valid visitor fields.");
                var comment=payload.S("comment").Trim();
                if(comment=="") throw new ApiException(400,"Enter instructions for the requester.");
                if(request.A("informationRequests").Items().Any(info=>info.S("status")=="PENDING"&&info.S("visitorFormId")==form.S("id")&&info.A("fields").Select(n=>n!.ToString()).SequenceEqual(fields)))
                    throw new ApiException(409,"An identical information request is already pending.");
                var originals=new JsonObject();foreach(var field in fields) originals[field]=form[field].Copy();
                request["currentStatus"]="PENDING_DOCUMENTATION";form["status"]="REVISION_REQUIRED";form["ecDecision"]="";form["idClassification"]="";form["ecDecisionReason"]="";form["ecDecisionAt"]=null;
                var name=string.IsNullOrEmpty(form.S("fullName"))?$"Visitor {form.I("sequence")}":form.S("fullName");
                var labels=fields.Select(f=>FieldLabels[f]).ToArray();
                request.A("informationRequests").Insert(0,J.Obj(new{id=NewId("info"),visitorFormId=form.S("id"),visitorName=name,fields,fieldLabels=labels,comment,originalValues=originals,changes=Array.Empty<object>(),status="PENDING",createdAt=now,respondedAt=(string?)null}));
                request.A("ecReviews").Insert(0,J.Obj(new{id=NewId("review"),reviewerId=user.S("name"),status="PendingDocumentation",decision="RequestDocumentation",comments=comment,reviewedAt=now,visitorFormIds=new[]{form.S("id")},visitorNames=new[]{name}}));
                context=$"Visitor: {name}. Fields: {string.Join(", ",labels)}. Instructions: {comment}.";
                break;
            }
            case "ec-approve":case "ec-reject":
            {
                var forms=SelectedEcForms(request,payload);
                var tag=payload.S("idClassification").Trim();
                if(tag is not ("Vendor" or "Visitor")) throw new ApiException(400,"Select Vendor or Visitor.");
                var names=forms.Select(f=>string.IsNullOrEmpty(f.S("fullName"))?$"Visitor {f.I("sequence")}":f.S("fullName")).ToArray();
                context=$"Visitors: {string.Join(", ",names)}. Tag: {tag}.";
                if(action=="ec-approve")
                {
                    var comment=payload.S("comment").Trim();
                    if(comment!="")context+=$" Remark: {comment}.";
                    foreach(var form in forms)
                    {
                        form["ecDecision"]="APPROVED";form["idClassification"]=tag;form["ecDecisionReason"]="";form["ecDecisionAt"]=now;
                        foreach(var record in form.A("receptionRecords").Items()) if(record.S("status")=="ENTRY_REJECTED"&&record.S("identityStatus")!="REJECTED")record["status"]="UPCOMING";
                    }
                    request.A("ecReviews").Insert(0,J.Obj(new{id=NewId("review"),reviewerId=user.S("name"),status="Approved",decision="Approve",comments=comment,reviewedAt=now,visitorFormIds=forms.Select(f=>f.S("id")).ToArray(),visitorNames=names}));
                }
                else
                {
                    var reason=payload.S("reason").Trim();
                    if(reason=="") throw new ApiException(400,"A rejection reason is required.");
                    context+=$" Reason: {reason}.";
                    foreach(var form in forms)
                    {
                        form["ecDecision"]="REJECTED";form["idClassification"]=tag;form["ecDecisionReason"]=reason;form["ecDecisionAt"]=now;
                        foreach(var record in form.A("receptionRecords").Items())record["status"]="ENTRY_REJECTED";
                    }
                    request.A("ecReviews").Insert(0,J.Obj(new{id=NewId("review"),reviewerId=user.S("name"),status="Rejected",decision="Reject",comments=reason,reviewedAt=now,visitorFormIds=forms.Select(f=>f.S("id")).ToArray(),visitorNames=names}));
                }
                UpdateScreeningStatus(request,now);
                request["rejectionReason"]=action=="ec-reject"&&request.S("currentStatus")=="REJECTED"?payload.S("reason").Trim():"";
                break;
            }
            case "verify-entry":case "check-in":case "check-out":case "no-show":
            {
                var(form,day,record)=SelectedVisit(request,payload);
                var name=string.IsNullOrEmpty(form.S("fullName"))?$"Visitor {form.I("sequence")}":form.S("fullName");
                var days=request.A("visitDays").Items().ToList();
                context=$"Visitor: {name}. Visit range: {(days.Count>0?$"{days[0].S("visitDate")} to {days[^1].S("visitDate")}":"Not scheduled")}.";
                if(form.S("ecDecision")!="APPROVED") throw new ApiException(409,"Only an approved visitor can be processed at reception.");
                var today=IstNow().ToString("yyyy-MM-dd");
                if(action is "verify-entry" or "check-in" && day.S("visitDate")!=today) throw new ApiException(409,"Reception processing is available only on the scheduled visit date.");
                if(action=="no-show"&&string.CompareOrdinal(day.S("visitDate"),today)>0) throw new ApiException(409,"A future visit cannot be marked as a no-show.");
                if(action=="verify-entry")
                {
                    if(record.S("status") is not ("UPCOMING" or "VERIFICATION_IN_PROGRESS" or "RECEPTION_VERIFICATION")) throw new ApiException(409,"Verification is not available for this visit.");
                    var decision=payload.S("decision").Trim().ToUpperInvariant();
                    if(decision is not ("APPROVE" or "REJECT")) throw new ApiException(400,"Select Approve or Reject.");
                    var remarks=payload.S("remarks").Trim();
                    if(decision=="REJECT")
                    {
                        if(remarks=="") throw new ApiException(400,"Remarks are required when entry is rejected.");
                        record["identityStatus"]="REJECTED";record["assetsStatus"]="REJECTED";record["identityHoldReason"]=remarks;
                        record["assetsHoldReason"]=remarks;record["verificationRemarks"]=remarks;record["holdReason"]=remarks;record["status"]="ENTRY_REJECTED";
                        foreach(var asset in form.A("assets").Items())asset["verificationStatus"]="Rejected";
                        context+=$" Entry rejected. Remarks: {remarks}.";
                    }
                    else
                    {
                        if(!payload.B("identityConfirmed"))throw new ApiException(400,"Confirm identity verification before approval.");
                        if(form.A("assets").Count>0)
                        {
                            if(!payload.B("assetsConfirmed"))throw new ApiException(400,"Confirm asset verification before approval.");
                            record["assetsStatus"]="APPROVED";
                        }
                        else record["assetsStatus"]="NOT_APPLICABLE";
                        record["identityStatus"]="APPROVED";record["identityHoldReason"]="";record["assetsHoldReason"]="";
                        record["verificationRemarks"]=remarks;record["holdReason"]="";record["status"]="RECEPTION_VERIFICATION";
                        foreach(var asset in form.A("assets").Items())asset["verificationStatus"]="Verified";
                        context+=" Identity and assets approved."+(remarks==""?"":$" Remarks: {remarks}.");
                    }
                }
                else if(action=="check-in")
                {
                    if(record.S("identityStatus")!="APPROVED"||record.S("assetsStatus") is not ("APPROVED" or "NOT_APPLICABLE")||record.S("status")!="RECEPTION_VERIFICATION")
                        throw new ApiException(409,"Identity and assets must be verified before check-in.");
                    if(form.A("receptionRecords").Items().Any(r=>r.S("id")!=record.S("id")&&r.S("status")=="CHECKED_IN")) throw new ApiException(409,"This visitor is already checked in for another visit date.");
                    var badge=payload.S("badgeNumber").Trim();
                    if(badge=="")throw new ApiException(400,"Badge ID is required.");
                    if(badge.Length>64)throw new ApiException(400,"Badge ID cannot exceed 64 characters.");
                    foreach(var other in await store.LoadAllAsync())
                        if(AllRecords(other).Any(r=>r.S("status")=="CHECKED_IN"&&r.S("badge").Equals(badge,StringComparison.OrdinalIgnoreCase)))
                            throw new ApiException(409,"That badge is already assigned to an active visitor.");
                    record["badge"]=badge;record["badgeType"]=BadgeType(request,form);record["status"]="CHECKED_IN";record["actualArrivalTime"]=now;
                }
                else if(action=="check-out")
                {
                    if(record.S("status")!="CHECKED_IN")throw new ApiException(409,"The visitor must be checked in before check-out.");
                    record["status"]="COMPLETED";record["actualDepartureTime"]=now;record["badgeReturnedAt"]=now;
                }
                else
                {
                    if(record.S("status") is not ("UPCOMING" or "VERIFICATION_IN_PROGRESS"))throw new ApiException(409,"This visit cannot be marked as a no-show.");
                    if(record.S("identityStatus")=="APPROVED"||record.S("assetsStatus")=="APPROVED")throw new ApiException(409,"A visitor cannot be marked as a no-show after identity or asset verification.");
                    record["status"]="NO_SHOW";
                }
                if(AllRecords(request).All(r=>r.S("status") is "COMPLETED" or "NO_SHOW" or "ENTRY_REJECTED" or "CANCELLED"))request["currentStatus"]="VISIT_PROCESS_COMPLETED";
                break;
            }
        }
        Audit(request,action.ToUpperInvariant().Replace('-','_'),$"{user.S("name")}: {ActionLabels[action]}."+(context==""?"":$" {context}"));
        await store.SaveAsync(request);
        return Detail(request,user.S("role")=="EXPORT_CONTROL",user.S("role")=="RECEPTION");
    }
}
