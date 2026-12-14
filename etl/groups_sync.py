#!/usr/bin/env python3
"""Google Groups sync: process PENDING rows of the Census_Email_lists sheet into
the actual Google Groups (the step a human used to do by hand).

maillist_sync.py / onboarding_processor.py append rows
  [Date, add_emails_to_groups, email, groupname, shiftboard, done=""]
This adds each pending email to its group via the Cloud Identity Groups API,
acting as Mew (group owner) with an OAuth refresh token, then marks done = "X".

  * already a member (HTTP 409)       -> done "X"
  * refused (other 4xx)               -> done "can't auto add (<code>)", for a human
  * transient (429 / 5xx / network)   -> left pending, retried next run

Run:
    cd ~/census-etl && source venv/bin/activate
    python groups_sync.py            # DRY RUN (default): list what would be added
    python groups_sync.py --live     # add + mark rows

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

from maillist_sync import ADD_FUNC, open_sheet

HERE = Path(__file__).resolve().parent
TOKEN_FILE = HERE / "secrets" / "groups_token.json"
API = "https://cloudidentity.googleapis.com/v1"
# ponytail: per-run cap, not a daily counter. Cron runs 6x/day -> 6*30 = 180,
# under Google's ~200 adds/day. Track a real daily count if the cadence changes.
MAX_ADDS_PER_RUN = 30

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
    ap.add_argument("--live", action="store_true", help="add members + mark rows")
    args = ap.parse_args()

    ws = open_sheet()
    rows = ws.get_all_values()
    # header: Date, function, email, groupname, shiftboard, done  (sheet row = index + 1)
    pending = [
        (i + 1, r[2].strip().lower(), r[3].strip())
        for i, r in enumerate(rows)
        if i
        and len(r) >= 4
        and r[1].strip() == ADD_FUNC
        and r[2].strip()
        and r[3].strip()
        and not (len(r) > 5 and r[5].strip())
    ]
    log.info("%s: %d pending rows", "LIVE" if args.live else "DRY RUN", len(pending))
    if not pending:
        return 0

    batch = pending[:MAX_ADDS_PER_RUN]
    if len(pending) > len(batch):
        log.info(
            "capped at %d this run; %d left for later runs", len(batch), len(pending) - len(batch)
        )

    if not args.live:
        for row, email, group in batch:
            log.info("  would add %s -> %s (sheet row %d)", email, group, row)
        return 0

    s = session()
    groups: dict[str, str] = {}
    marks = []
    for row, email, group in batch:
        try:
            done = add_member(s, group_name(s, group.lower(), groups), email)
        except Exception as e:  # network / lookup failure: leave pending
            log.warning("  error for %s -> %s: %s", email, group, e)
            continue
        if done:
            marks.append({"range": f"F{row}", "values": [[done]]})
            log.info("  %s -> %s: %s", email, group, done)

    if marks:
        ws.batch_update(marks, value_input_option="RAW")
    log.info("marked %d rows", len(marks))
    return 0


if __name__ == "__main__":
    sys.exit(main())
