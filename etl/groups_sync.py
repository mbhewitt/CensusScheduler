#!/usr/bin/env python3
"""Google Groups sync: process PENDING rows of the Census_Email_lists sheet into
the actual Google Groups (the step a human used to do by hand).

maillist_sync.py / onboarding_processor.py append rows
  [Date, add_emails_to_groups | remove_emails_from_groups, email, groupname, shiftboard, done=""]
This applies each pending row via the Cloud Identity Groups API, acting as Mew
(group owner) with an OAuth refresh token, then marks done = "X".
Adds and the annual CensusNewVolunteers@ reset rows run on cron. Other removals
run only with --removals, by hand, after Mew has reviewed the pending remove rows
(Mew 2026-12-14). Staff lists are never touched.

  * already a member (HTTP 409)       -> done "X"
  * refused (other 4xx)               -> done "can't auto add (<code>)", for a human
  * transient (429 / 5xx / network)   -> left pending, retried next run

Run:
    cd ~/census-etl && source venv/bin/activate
    python groups_sync.py            # DRY RUN (default): list what would be added
    python groups_sync.py --live     # add + mark rows
    python groups_sync.py --live --removals   # also remove (after review)

Token: secrets/groups_token.json (authorized-user JSON, scope cloud-identity.groups,
Internal consent screen in GCP project "Census – Google Groups Sync").
"""

from __future__ import annotations

import argparse
import logging
import sys
from pathlib import Path

from google.auth.transport.requests import AuthorizedSession
from google.oauth2.credentials import Credentials

from maillist_sync import ADD_FUNC, REMOVE_FUNC, RESET_FUNC, open_sheet

HERE = Path(__file__).resolve().parent
TOKEN_FILE = HERE / "secrets" / "groups_token.json"
API = "https://cloudidentity.googleapis.com/v1"
# ponytail: per-run cap, not a daily counter. Cron runs 6x/day -> 6*30 = 180,
# under Google's ~200 adds/day. Track a real daily count if the cadence changes.
MAX_ADDS_PER_RUN = 30
# Staff lists: never automated, whatever the sheet says.
STAFF_GROUPS = {
    "census@burningman.org",
    "censusleadership@burningman.org",
    "censusvolunteercoordinators@burningman.org",
}

log = logging.getLogger("groups_sync")


def session() -> AuthorizedSession:
    creds = Credentials.from_authorized_user_file(str(TOKEN_FILE))
    return AuthorizedSession(creds)


def group_name(s: AuthorizedSession, email: str, cache: dict[str, str]) -> str:
    if email not in cache:
        r = s.get(f"{API}/groups:lookup", params={"groupKey.id": email})
        r.raise_for_status()
        cache[email] = r.json()["name"]
    return cache[email]


def group_members(s: AuthorizedSession, email: str) -> tuple[set[str], set[str]] | None:
    """(member addresses, owner/manager addresses), lowercased, or None if the
    group can't be read."""
    try:
        name = group_name(s, email.lower(), {})
    except Exception as e:
        log.warning("lookup %s failed: %s", email, e)
        return None
    out: set[str] = set()
    managers: set[str] = set()
    token = ""
    while True:
        r = s.get(
            f"{API}/{name}/memberships",
            params={"pageSize": 500, "pageToken": token, "view": "FULL"},
        )
        if not r.ok:
            log.warning("members of %s: %s", email, r.status_code)
            return None
        j = r.json()
        for m in j.get("memberships", []):
            em = m["preferredMemberKey"]["id"].lower()
            out.add(em)
            if any(r["name"] in ("OWNER", "MANAGER") for r in m.get("roles", [])):
                managers.add(em)
        token = j.get("nextPageToken")
        if not token:
            return out, managers


def remove_member(s: AuthorizedSession, group: str, email: str) -> str | None:
    """Return the done-cell value, or None to leave the row pending."""
    r = s.get(f"{API}/{group}/memberships:lookup", params={"memberKey.id": email})
    if r.status_code in (403, 404):  # not a member
        return "X"
    if r.ok:
        r = s.delete(f"{API}/{r.json()['name']}")
        if r.ok or r.status_code == 404:
            return "X"
    if r.status_code == 429 or r.status_code >= 500:
        log.warning("  %s removing %s, retry next run", r.status_code, email)
        return None
    log.warning("  refused %s removing %s: %s", r.status_code, email, r.text[:200])
    return f"can't auto remove ({r.status_code})"


def add_member(s: AuthorizedSession, group: str, email: str) -> str | None:
    """Return the done-cell value, or None to leave the row pending."""
    r = s.post(
        f"{API}/{group}/memberships",
        json={"preferredMemberKey": {"id": email}, "roles": [{"name": "MEMBER"}]},
    )
    if r.ok or r.status_code == 409:
        return "X"
    # ponytail: 403 is ambiguous (address Google won't accept, e.g. a dead domain,
    # vs. lost owner rights). Marked per row; if a whole run marks 403, check the
    # token's group roles and clear those done cells.
    if r.status_code == 429 or r.status_code >= 500:
        log.warning("  %s for %s, left pending: %s", r.status_code, email, r.text[:200])
        return None
    log.warning("  refused %s for %s: %s", r.status_code, email, r.text[:200])
    return f"can't auto add ({r.status_code})"


def main() -> int:
    logging.basicConfig(
        level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s"
    )
    ap = argparse.ArgumentParser()
    ap.add_argument("--live", action="store_true", help="apply rows + mark them")
    ap.add_argument("--removals", action="store_true", help="also do remove rows (after review)")
    args = ap.parse_args()

    reset_prefix = RESET_FUNC.split("{")[0]

    def func_for(name: str):
        if name == ADD_FUNC:
            return add_member
        if name.startswith(reset_prefix) or (args.removals and name == REMOVE_FUNC):
            return remove_member
        return None

    ws = open_sheet()
    rows = ws.get_all_values()
    # header: Date, function, email, groupname, shiftboard, done  (sheet row = index + 1)
    pending = [
        (i + 1, r[1].strip(), r[2].strip().lower(), r[3].strip())
        for i, r in enumerate(rows)
        if i
        and len(r) >= 4
        and func_for(r[1].strip())
        and r[2].strip()
        and r[3].strip().lower() not in STAFF_GROUPS
        and not (len(r) > 5 and r[5].strip())
    ]
    log.info("%s: %d pending rows", "LIVE" if args.live else "DRY RUN", len(pending))
    if not pending:
        return 0

    adds = [p for p in pending if p[1] == ADD_FUNC]
    batch = [p for p in pending if p[1] != ADD_FUNC] + adds[:MAX_ADDS_PER_RUN]
    if len(adds) > MAX_ADDS_PER_RUN:
        log.info(
            "adds capped at %d this run; %d left", MAX_ADDS_PER_RUN, len(adds) - MAX_ADDS_PER_RUN
        )

    if not args.live:
        for row, func, email, group in batch:
            log.info("  would %s %s -> %s (sheet row %d)", func, email, group, row)
        return 0

    s = session()
    groups: dict[str, str] = {}
    marks = []
    for row, func, email, group in batch:
        try:
            done = func_for(func)(s, group_name(s, group.lower(), groups), email)
        except Exception as e:  # network / lookup failure: leave pending
            log.warning("  error for %s -> %s: %s", email, group, e)
            continue
        if done:
            marks.append({"range": f"F{row}", "values": [[done]]})
            log.info("  %s %s -> %s: %s", func, email, group, done)

    if marks:
        ws.batch_update(marks, value_input_option="RAW")
    log.info("marked %d rows", len(marks))
    return 0


if __name__ == "__main__":
    sys.exit(main())
