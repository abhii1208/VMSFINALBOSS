"""Compare public JSON response structures from original and converted APIs."""
import json
import sys
import urllib.request

original, converted = (item.rstrip("/") for item in sys.argv[1:3])
roles = ["role-host", "role-export-control", "role-security-reception"]


def get(base, path, role):
    request = urllib.request.Request(base + path, headers={"X-Visitor-Role": role})
    with urllib.request.urlopen(request, timeout=30) as response:
        return json.load(response)


def shape(value):
    if isinstance(value, dict):
        return {key: shape(item) for key, item in value.items()}
    if isinstance(value, list):
        return [shape(value[0])] if value else []
    if value is None:
        return "null"
    return type(value).__name__


def compare(left, right, path=""):
    problems = []
    if isinstance(left, dict) and isinstance(right, dict):
        for key in sorted(set(left) | set(right)):
            here = path + "/" + key
            if key not in left or key not in right:
                problems.append(here + " missing")
            else:
                problems.extend(compare(left[key], right[key], here))
    elif isinstance(left, list) and isinstance(right, list):
        if left and right:
            problems.extend(compare(left[0], right[0], path + "[]"))
    elif left != right and {left, right} != {"null", "str"}:
        problems.append(path + f" {left} != {right}")
    return problems


for role in roles:
    paths = ["/api/visitor-requests", "/api/dashboard", "/api/analytics"]
    if role == "role-export-control":
        paths.append("/api/ec/dashboard")
    if role == "role-security-reception":
        paths.append("/api/reception/dashboard")
    for base in (original, converted):
        items = get(base, "/api/visitor-requests", role)["items"]
        if items:
            paths.append("/api/visitor-requests/{id}")
            break
    for path in dict.fromkeys(paths):
        values = []
        for base in (original, converted):
            selected = path
            if "{id}" in path:
                item = get(base, "/api/visitor-requests", role)["items"][0]
                selected = path.replace("{id}", item["id"])
            values.append(shape(get(base, selected, role)))
        issues = compare(*values)
        if issues:
            print(role, path, "\n".join(issues[:30]))
            raise SystemExit(1)
        print(role, path, "shape-matched")
