"""Exercise revision, PDF, schedule and authorization branches on either API."""
import json
import sys
import urllib.error
import urllib.request
from datetime import datetime, timedelta, timezone

base = sys.argv[1].rstrip("/")
host, ec, reception = "role-host", "role-export-control", "role-security-reception"


def call(method, path, role=None, payload=None, content_type="application/json"):
    data = json.dumps(payload).encode() if isinstance(payload, dict) else payload
    headers = {"X-Visitor-Role": role} if role else {}
    if data is not None:
        headers["Content-Type"] = content_type
    request = urllib.request.Request(base + path, data=data, method=method, headers=headers)
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            raw = response.read()
            return response.status, json.loads(raw) if "application/json" in response.headers.get("Content-Type", "") else raw
    except urllib.error.HTTPError as error:
        raw = error.read()
        return error.code, json.loads(raw) if raw else None


def ok(*args, **kwargs):
    status, result = call(*args, **kwargs)
    assert 200 <= status < 300, (args, status, result)
    return result


def blocked(expected, *args, **kwargs):
    status, result = call(*args, **kwargs)
    assert status == expected, (args, expected, status, result)


now = datetime.now(timezone(timedelta(hours=5, minutes=30)))
start = (now + timedelta(days=2)).replace(hour=10, minute=0, second=0, microsecond=0)
end = start + timedelta(hours=2)
visit = ok("POST", "/api/visitor-requests", host, {
    "visitorType": "External", "visitingSite": "Delhi", "numberOfVisitors": 1,
    "visitPurposeType": "Non-Technical", "purpose": "Revision parity " + now.isoformat(),
    "mainHostName": "Sample Host", "startDate": start.strftime("%Y-%m-%d"),
    "startTime": start.strftime("%H:%M"), "endDate": end.strftime("%Y-%m-%d"), "endTime": end.strftime("%H:%M")
})
request_id, form_id = visit["id"], visit["visitorFormIds"][0]
form = {
    "firstName": "Gamma", "middleName": "", "lastName": "Visitor", "citizenship": "India",
    "designation": "Analyst", "companyName": "Example Company", "companyAddress": "2 Main Street",
    "officeCity": "Delhi", "officeCountry": "India", "phoneCountry": "India", "telephone": "9999999993",
    "email": "", "idType": "Passport", "otherIdType": "", "assets": []
}
ok("POST", f"/api/visitor-forms/{form_id}/submit", host, form)
pdf = b"%PDF-1.4\n% parity test\n"
status, upload = call("POST", f"/api/visitor-forms/{form_id}/screening-results", host, pdf, "application/pdf")
assert status == 201 and upload["fileSize"] == len(pdf), (status, upload)
assert ok("GET", f"/api/visitor-forms/{form_id}/screening-results", ec) == pdf
blocked(403, "GET", f"/api/visitor-forms/{form_id}/screening-results", reception)
ok("POST", f"/api/visitor-requests/{request_id}/actions", host, {"action": "host-review"})
ok("POST", f"/api/visitor-requests/{request_id}/actions", host, {"action": "send-to-ec"})
blocked(409, "POST", f"/api/visitor-forms/{form_id}/submit", host, form)
docs = ok("POST", f"/api/visitor-requests/{request_id}/actions", ec, {
    "action": "ec-request-documents", "visitorFormId": form_id, "fields": ["designation"], "comment": "Update role"
})
assert docs["currentStatus"] == "PENDING_DOCUMENTATION"
editable = ok("GET", f"/api/visitor-forms/{form_id}", host)
assert editable["requestedFields"] == ["designation"]
blocked(400, "POST", f"/api/visitor-forms/{form_id}/submit", host, form)
form["designation"] = "Senior Analyst"
updated = ok("POST", f"/api/visitor-forms/{form_id}/submit", host, form)
assert updated["currentStatus"] == "DOCUMENTATION_SUBMITTED"
approved = ok("POST", f"/api/visitor-requests/{request_id}/actions", ec, {
    "action": "ec-approve", "visitorFormIds": [form_id], "idClassification": "Visitor"
})
assert approved["currentStatus"] == "APPROVED"
new_start, new_end = start + timedelta(days=1), end + timedelta(days=1)
rescheduled = ok("POST", f"/api/visitor-requests/{request_id}/actions", host, {
    "action": "reschedule", "startDate": new_start.strftime("%Y-%m-%d"), "startTime": new_start.strftime("%H:%M"),
    "endDate": new_end.strftime("%Y-%m-%d"), "endTime": new_end.strftime("%H:%M"), "reason": "Changed meeting"
})
assert rescheduled["currentStatus"] == "HOST_REVIEW"
assert rescheduled["visitors"][0]["ecDecision"] == ""
assert len(rescheduled["scheduleChanges"]) == 1
blocked(403, "GET", "/api/ec/dashboard", host)
cancelled = ok("POST", f"/api/visitor-requests/{request_id}/actions", host, {"action": "cancel", "reason": "No longer needed"})
assert cancelled["currentStatus"] == "CANCELLED"
blocked(409, "POST", f"/api/visitor-requests/{request_id}/actions", host, {"action": "send-to-ec"})
print(json.dumps({"pdf": upload["fileSize"], "documentation": updated["currentStatus"],
                  "approval": approved["currentStatus"], "reschedule": rescheduled["currentStatus"],
                  "cancel": cancelled["currentStatus"], "auditEvents": len(cancelled["auditHistory"])}))
