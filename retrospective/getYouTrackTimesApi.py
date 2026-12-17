import requests, csv
from datetime import datetime
BASE = "https://polito-se2-26-08.youtrack.cloud"  
TOKEN = "token"                        # change
PROJECT = "MH"

H = {"Authorization": f"Bearer {TOKEN}", "Accept": "application/json"}
issues = requests.get(f"{BASE}/api/issues", headers=H, params={
    "query": f"project: {PROJECT}",
    "fields": "idReadable,created,resolved,links(direction,linkType(name),issues(idReadable))",
    "$top": 1000,
}).json()


fmt = lambda t: datetime.fromtimestamp(t / 1000).strftime("%Y-%m-%d %H:%M") if t else ""
rows = []
for it in issues:
    acts = requests.get(f"{BASE}/api/issues/{it['idReadable']}/activities", headers=H, params={
        "categories": "CustomFieldCategory",
        "fields": "timestamp,field(name),added(name)",
    }).json()

    first_ip = None
    for a in sorted(acts, key=lambda x: x["timestamp"]):
        if a.get("field", {}).get("name") == "State":
            added = a.get("added") or []
            if isinstance(added, dict):
                added = [added]
            if any(x.get("name") == "In Progress" for x in added):
                first_ip = a["timestamp"]
                break
    parent = ""
    for l in it.get("links", []):
        if l["linkType"]["name"] == "Subtask" and l["direction"] == "INWARD" and l["issues"]:
            parent = l["issues"][0]["idReadable"]
    rows.append([it["idReadable"], fmt(it["created"]), fmt(first_ip), fmt(it.get("resolved")), parent])

with open("first_in_progress.csv", "w", newline="", encoding="utf-8") as f:
    w = csv.writer(f)
    w.writerow(["Issue Id", "Created", "First In Progress", "Resolved", "Parent"])
    w.writerows(rows)
