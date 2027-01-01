"""#875 (Mew 2026-11-28): ETL writes to the app's tables go through the app's
API, so row history names the job (changed_by = a fixed system id) and the
app's checks apply. Auth: Bearer CENSUS_CRON_SECRET from secrets/etl.env
(the app's CRON_SECRET). The app is on this host at localhost:3000.
"""
import json
import os
import urllib.request


def post(path, body=None, timeout=120):
    req = urllib.request.Request(
        os.environ.get("CENSUS_APP_URL", "http://localhost:3000") + path,
        data=json.dumps(body or {}).encode(),
        headers={
            "Authorization": "Bearer " + os.environ["CENSUS_CRON_SECRET"],
            "Content-Type": "application/json",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=timeout) as res:
        return json.load(res)


def enqueue_email(to, subject, body_text, category, body_html=None, reply_to=None):
    """Queue one email via POST /api/cron/email-queue. Returns the queue id."""
    return post("/api/cron/email-queue", {
        "bodyHtml": body_html, "bodyText": body_text, "category": category,
        "replyTo": reply_to, "subject": subject, "to": to,
    })["id"]
