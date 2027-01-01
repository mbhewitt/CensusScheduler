#!/usr/bin/env python3
"""Make the two opt-in Google lists match the checkboxes in "Get more involved
with Census" (Mew 2026-12-31).

Per list: read the real members, send them to the app, and get back who to add
and who to take off (POST /api/cron/mailing-lists; the rules and their tests
live there). Apply that through the Cloud Identity Groups API, acting as Mew,
then tell the app what the list looks like now.

People only come off here because they unticked the box themselves (Mew
2026-12-31: right away). Every other removal still waits for Mew's review
(2026-12-14). Owners and managers are never taken off: their box ticks itself
again, and they leave through Google Groups.

    cd ~/census-etl && venv/bin/python list_optins.py          # dry run
    cd ~/census-etl && venv/bin/python list_optins.py --live   # apply

Cron runs it every 2 minutes, so a live run only logs when something changed.

Token: secrets/groups_token.json (scope cloud-identity.groups).
"""
from __future__ import annotations

import logging
import sys
from pathlib import Path

from dotenv import load_dotenv
from google.auth.transport.requests import AuthorizedSession
from google.oauth2.credentials import Credentials

from census_api import post

HERE = Path(__file__).resolve().parent
API = "https://cloudidentity.googleapis.com/v1"
LISTS = {
    "datanerds": "censusdatanerds@burningman.org",
    "yearround": "censusyearround@burningman.org",
}
log = logging.getLogger("list_optins")


def read_list(s, group: str) -> tuple[dict[str, str], set[str]]:
    """({address: membership name}, addresses that own or manage the list)."""
    members, managers, token = {}, set(), ""
    while True:
        r = s.get(
            f"{API}/{group}/memberships",
            params={"pageSize": 500, "pageToken": token, "view": "FULL"},
        )
        r.raise_for_status()  # never act on half a list
        page = r.json()
        for m in page.get("memberships", []):
            address = m["preferredMemberKey"]["id"].lower()
            members[address] = m["name"]
            if any(role["name"] in ("OWNER", "MANAGER") for role in m.get("roles", [])):
                managers.add(address)
        token = page.get("nextPageToken")
        if not token:
            return members, managers


def sync(s, key: str, address: str, live: bool, app=post) -> None:
    r = s.get(f"{API}/groups:lookup", params={"groupKey.id": address})
    r.raise_for_status()
    group = r.json()["name"]
    members, managers = read_list(s, group)
    path = "/api/cron/mailing-lists"
    plan = app(path, {"list": key, "members": list(members), "dryRun": not live})
    add, remove = plan["add"], plan["remove"]
    if not live or add or remove or plan["seen"]:
        log.info(
            "%s%s: %d members, %d to add, %d to take off, %d boxes updated",
            "" if live else "DRY RUN ", key, len(members), len(add), len(remove), plan["seen"],
        )
    if not live or not (add or remove):
        return

    refused = []
    for a in add:
        r = s.post(
            f"{API}/{group}/memberships",
            json={"preferredMemberKey": {"id": a}, "roles": [{"name": "MEMBER"}]},
        )
        # 409 = already a member. ponytail: when that is under another address of
        # theirs, the next run can't see it and unticks the box; they still get
        # the mail. Look members up one by one if anyone runs into it.
        if r.ok or r.status_code == 409:
            members[a] = ""
        elif r.status_code == 429 or r.status_code >= 500:
            log.warning("%s: %s while adding, will retry next run", key, r.status_code)
        else:
            log.warning("%s: Google refused %s (%s)", key, a, r.status_code)
            refused.append(a)
    for a in remove:
        if a in managers:
            log.info("%s: someone who manages the list unticked it, left on", key)
            refused.append(a)
            continue
        r = s.delete(f"{API}/{members[a]}")
        if r.ok or r.status_code == 404:
            del members[a]
        else:
            log.warning("%s: %s while taking off, will retry next run", key, r.status_code)
    app(path, {"list": key, "members": list(members), "refused": refused})


def main() -> int:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    load_dotenv(HERE / "secrets" / "etl.env")
    creds = Credentials.from_authorized_user_file(str(HERE / "secrets" / "groups_token.json"))
    s, failed = AuthorizedSession(creds), False
    for key, address in LISTS.items():
        try:
            sync(s, key, address, "--live" in sys.argv)
        except Exception as e:  # one list failing must not stop the other
            log.error("%s: %s", key, e)
            failed = True
    return int(failed)


if __name__ == "__main__":
    sys.exit(main())
