"""Exercise the same public API workflow against either implementation.

Usage: python3 tests/flow.py http://127.0.0.1:8000
"""
from __future__ import annotations

import json
import sys
import urllib.error
import urllib.request
from datetime import datetime, timedelta, timezone

BASE = sys.argv[1].rstrip("/")
HOST = "role-host"
EC = "role-export-control"
RECEPTION = "role-security-reception"


def call(method: str, path: str, actor: str | None = None, payload: dict | None = None):
    body = json.dumps(payload).encode() if payload is not None else None
    headers = {"X-Visitor-Role": actor} if actor else {}
    if body is not None:
        headers["Content-Type"] = "application/json"
    request = urllib.request.Request(BASE + path, data=body, method=method, headers=headers)
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            data = response.read()
            kind = response.headers.get("Content-Type", "")
            return response.status, json.loads(data) if "application/json" in kind else data
    except urllib.error.HTTPError as error:
        data = error.read()
        return error.code, json.loads(data) if data else None


def ok(method, path, actor=None, payload=None):
    status, data = call(method, path, actor, payload)
    assert 200 <= status < 300, (method, path, status, data)
    return data


def form_payload(first, last, phone):
    return {
        "firstName": first, "middleName": "", "lastName": last,
        "citizenship": "India", "designation": "Engineer", "companyName": "Example Company",
        "companyAddress": "1 Main Street", "officeCity": "Bengaluru", "officeCountry": "India",
        "phoneCountry": "India", "telephone": phone, "email": "", "idType": "Passport",
        "otherIdType": "", "assets": [{"assetType": "Laptop", "description": "Work laptop", "serialNumber": "SER-" + phone}],
    }


now = datetime.now(timezone(timedelta(hours=5, minutes=30)))
start = (now + timedelta(minutes=10)).replace(second=0, microsecond=0)
end = start + timedelta(hours=2)
visit = ok("POST", "/api/visitor-requests", HOST, {
    "visitorType": "External", "visitingSite": "Bengaluru", "numberOfVisitors": 2,
    "visitPurposeType": "Technical", "purpose": "Parity workflow", "areasToVisit": "Lab",
    "mainHostName": "Example Host", "hostDepartment": "Engineering", "escortingHostName": "Escort",
    "startDate": start.strftime("%Y-%m-%d"), "startTime": start.strftime("%H:%M"),
    "endDate": end.strftime("%Y-%m-%d"), "endTime": end.strftime("%H:%M"),
    "faculty": False, "gtr": False,
})
request_id = visit["id"]
assert visit["currentStatus"] == "DRAFT"
form_ids = visit["visitorFormIds"]
first = ok("POST", f"/api/visitor-forms/{form_ids[0]}/submit", HOST, form_payload("Alpha", "Visitor", "9999999991"))
assert first["currentStatus"] == "VISITOR_FORM_PENDING"
second = ok("POST", f"/api/visitor-forms/{form_ids[1]}/submit", HOST, form_payload("Beta", "Visitor", "9999999992"))
assert second["currentStatus"] == "VISITOR_FORM_SUBMITTED"
review = ok("POST", f"/api/visitor-requests/{request_id}/actions", HOST, {"action": "host-review"})
assert review["currentStatus"] == "HOST_REVIEW"
pending = ok("POST", f"/api/visitor-requests/{request_id}/actions", HOST, {"action": "send-to-ec"})
assert pending["currentStatus"] == "PENDING_EC_REVIEW"
approved = ok("POST", f"/api/visitor-requests/{request_id}/actions", EC, {
    "action": "ec-approve", "visitorFormIds": [form_ids[0]], "idClassification": "Visitor", "comment": "Approved"
})
assert approved["currentStatus"] == "PENDING_EC_REVIEW"
partial = ok("POST", f"/api/visitor-requests/{request_id}/actions", EC, {
    "action": "ec-reject", "visitorFormIds": [form_ids[1]], "idClassification": "Vendor", "reason": "Screening result"
})
assert partial["currentStatus"] == "PARTIALLY_APPROVED"
assert [item["ecDecision"] for item in partial["visitors"]] == ["APPROVED", "REJECTED"]

reception_status = "SKIPPED"
if partial["visitDays"][0]["visitDate"] == now.date().isoformat():
    day_id = partial["visitDays"][0]["id"]
    selected = {"visitorFormId": form_ids[0], "visitDayId": day_id}
    verified = ok("POST", f"/api/visitor-requests/{request_id}/actions", RECEPTION, {
        "action": "verify-entry", **selected, "decision": "APPROVE", "identityConfirmed": True, "assetsConfirmed": True, "remarks": "Matched"
    })
    record = verified["visitors"][0]["receptionRecords"][0]
    assert record["status"] == "RECEPTION_VERIFICATION"
    checked_in = ok("POST", f"/api/visitor-requests/{request_id}/actions", RECEPTION, {
        "action": "check-in", **selected, "badgeNumber": "TEST-001"
    })
    assert checked_in["visitors"][0]["receptionRecords"][0]["status"] == "CHECKED_IN"
    checked_out = ok("POST", f"/api/visitor-requests/{request_id}/actions", RECEPTION, {
        "action": "check-out", **selected
    })
    assert checked_out["visitors"][0]["receptionRecords"][0]["status"] == "COMPLETED"
    reception_status = checked_out["currentStatus"]

items = ok("GET", "/api/visitor-requests", HOST)
assert any(item["id"] == request_id for item in items["items"])
analytics = ok("GET", "/api/analytics", EC)
assert any(row["requestId"] == request_id for row in analytics["rows"])
csv = ok("GET", "/api/analytics/export.csv", EC)
xlsx = ok("GET", "/api/analytics/export.xlsx", EC)
assert csv.startswith(b"\xef\xbb\xbf")
assert xlsx.startswith(b"PK")
print(json.dumps({"created": visit["currentStatus"], "forms": second["currentStatus"],
                  "submitted": pending["currentStatus"], "screening": partial["currentStatus"],
                  "reception": reception_status, "visitorCount": len(partial["visitors"]),
                  "analyticsRows": len([row for row in analytics["rows"] if row["requestId"] == request_id])}))
