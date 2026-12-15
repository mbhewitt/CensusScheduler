#!/usr/bin/env python3
"""Mailing-list generator: keep the Census_Email_lists Google Sheet current.

Replaces the legacy generator that (a) ran off stale data and (b) wrote a
literal, unsubstituted `$year` group name. This is the "new generator" — a
regular cron job on the prod ETL box.

What it does, idempotently, each run:
  1. Figure out the current burn year Y from op_dates, and the burn anchors:
       - gates-open Sunday  = Labor Day(Y) - 8 days
       - "burn end"         = Labor Day(Y) + 7 days (one week after close)
     (Labor Day = first Monday of September.)
  2. Compute who SHOULD be on each list from the prod DB (Mew 2026-12-14):
       - CensusVolunteers{Y}@  : anyone with a shift dated in
         [burn_end(Y-1), burn_end(Y)] (app op_volunteer_shifts or Shiftboard
         sb_shifts).
       - CensusVolunteers{Y-1}@: last burn year's volunteers (op_shift_history),
         so a changed address lands on last year's list too.
       - CensusVolunteers@     : anyone with a shift in the past 8 burn years
         (op_shift_history, the combined Shiftboard + legacy + app record).
       - CensusNewVolunteers@  : joined the census team since the latest
         gates-open Sunday (Shiftboard, or app-only account). Reset once a year
         on the Saturday before gates open: every member except owners/managers
         is removed (automatic), and the window moves to the next day.
       - CensusCampers@        : mirrors the CensusLabCamp / CounterCultureCamp
         roles. No years; members without a role get remove rows (reviewed),
         only Feb..Aug so last burn's campers stay on through the off-season.
     Staff lists (census@, censusleadership@, censusvolunteercoordinators@) and
     censusdatanerds@ / censusyearround@ are not automated.
     Address = the app email, else the current Shiftboard email. Never added:
     app accounts with DoNotContact or NoLogin; people not in the app whose
     Shiftboard "Receives Email" or "Receives Notifications" is No.
  3. Read the sheet and the groups' real members (Cloud Identity, read-only),
     and append a PENDING add row for each address that is in neither, so a
     changed address is added alongside the old one. Append a PENDING remove
     row for every address of an excluded person that is still in a group.
     groups_sync.py processes the rows: adds on cron, removals only by hand
     after review. Writing the sheet never emails anyone.

Run:
    cd ~/census-etl && source venv/bin/activate
    python maillist_sync.py --dry-run   # report what would be added
    python maillist_sync.py             # append the pending rows
"""

from __future__ import annotations

import argparse
import datetime as dt
import logging
import os
import sys
from pathlib import Path

import gspread
import pymysql
from dotenv import load_dotenv
from google.oauth2.service_account import Credentials

HERE = Path(__file__).resolve().parent
load_dotenv(HERE / "secrets" / "etl.env")

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
log = logging.getLogger("maillist_sync")

NEW_GROUP = "CensusNewVolunteers@burningman.org"
OVERALL_GROUP = "CensusVolunteers@burningman.org"
CAMPERS_GROUP = "CensusCampers@burningman.org"
OVERALL_YEARS = 8
ADD_FUNC = "add_emails_to_groups"
REMOVE_FUNC = "remove_emails_from_groups"
RESET_FUNC = "reset_new_volunteers_{year}"  # annual NEW_GROUP reset, applied automatically
DNC_ROLE, NOLOGIN_ROLE = 2000043, 2000040
CAMP_ROLES = (2000008, 2000009)  # CounterCultureCamp, CensusLabCamp
SHEET_TAB = "Sheet1"


def get_db() -> pymysql.connections.Connection:
    return pymysql.connect(
        host=os.environ["MYSQL_HOST"],
        user=os.environ["MYSQL_USER"],
        password=os.environ["MYSQL_PASSWORD"],
        database=os.environ["MYSQL_DATABASE"],
        ssl={"ssl": {}},
        autocommit=False,
        charset="utf8mb4",
        cursorclass=pymysql.cursors.DictCursor,
    )


def labor_day(year: int) -> dt.date:
    """First Monday of September."""
    d = dt.date(year, 9, 1)
    return d + dt.timedelta(days=(0 - d.weekday()) % 7)  # Monday == 0


def gates_open(year: int) -> dt.date:
    return labor_day(year) - dt.timedelta(days=8)  # gates-open Sunday


def burn_end(year: int) -> dt.date:
    return labor_day(year) + dt.timedelta(days=7)  # one week after close


def new_since(today: dt.date) -> dt.date:
    """Start of the 'new volunteer' window: the latest gates-open Sunday, switching
    over on the Saturday before (when CensusNewVolunteers@ is reset)."""
    y = today.year if today >= gates_open(today.year) - dt.timedelta(days=1) else today.year - 1
    return gates_open(y)


def current_burn_year(db) -> int:
    with db.cursor() as cur:
        cur.execute("SELECT MAX(YEAR(`date`)) AS y FROM op_dates")
        return int(cur.fetchone()["y"])


def volunteers_with_shift(db, start: dt.date, end: dt.date) -> dict[str, str]:
    """{shiftboard_id: email} with a shift dated in [start, end], from EITHER the
    app (op_volunteer_shifts) OR Shiftboard (sb_shifts, populated by
    etl_sb_shifts). Covers Mew's "signed up in Shiftboard OR the app"."""
    out: dict[str, str] = {}
    with db.cursor() as cur:
        # app signups
        cur.execute(
            """
            SELECT DISTINCT v.shiftboard_id AS sb, LOWER(v.email) AS email
            FROM op_volunteer_shifts vs
            JOIN op_volunteers v ON v.shiftboard_id = vs.shiftboard_id
            JOIN op_shift_time_position stp ON vs.time_position_id = stp.time_position_id
            JOIN op_shift_times st ON stp.shift_times_id = st.shift_times_id
            JOIN op_dates d ON st.start_date_id = d.date_id
            WHERE vs.remove_shift = 0 AND st.remove_shift_time = 0
              AND stp.remove_time_position = 0
              AND v.shiftboard_id > 0 AND v.delete_volunteer = 0
              AND v.email IS NOT NULL AND v.email <> ''
              AND d.`date` BETWEEN %s AND %s
            """,
            (start, end),
        )
        for r in cur.fetchall():
            out[str(r["sb"])] = r["email"]
        # Shiftboard signups (prefer the op_volunteers email if we have one)
        cur.execute(
            """
            SELECT DISTINCT s.shiftboard_id AS sb,
                   LOWER(COALESCE(NULLIF(v.email, ''), s.email)) AS email
            FROM sb_shifts s
            LEFT JOIN op_volunteers v
                   ON v.shiftboard_id = s.shiftboard_id AND v.delete_volunteer = 0
            WHERE s.shiftboard_id > 0
              AND s.`date` BETWEEN %s AND %s
              AND COALESCE(NULLIF(v.email, ''), s.email) <> ''
            """,
            (start, end),
        )
        for r in cur.fetchall():
            out.setdefault(str(r["sb"]), r["email"])  # don't clobber app email
    return out


def new_volunteers(db, since: dt.date) -> dict[str, str]:
    """{shiftboard_id: email} for new volunteers (Mew's definition):

    (A) added to the Census team in Shiftboard since last burn — detected as a
        sb_pinfo row with source='shiftboard_etl' AND no historical_seed row for
        that shiftboard_id (a genuinely new member, not an email-change re-version
        of a seeded one), whose first etl valid_from is >= `since`.
    (B) added to the app with an unknown shiftboard id since `since` — an
        op_volunteers row with no sb_pinfo profile at all (the okta callback
        generated a random id), created on or after `since`.

    NOTE: do NOT use MIN(valid_from) across all sources as a join date — most
    people have a single seeded row whose valid_from is a profile-snapshot date,
    not their join, which mislabels returning vets as new.
    """
    out: dict[str, str] = {}
    with db.cursor() as cur:
        # (A) new Shiftboard team members
        cur.execute(
            """
            SELECT e.shiftboard_id AS sb, LOWER(MIN(e.email)) AS email
            FROM sb_pinfo e
            WHERE e.source = 'shiftboard_etl'
              AND NOT EXISTS (
                SELECT 1 FROM sb_pinfo h
                WHERE h.shiftboard_id = e.shiftboard_id AND h.source = 'historical_seed'
              )
            GROUP BY e.shiftboard_id
            HAVING MIN(e.valid_from) >= %s AND MIN(e.email) IS NOT NULL AND MIN(e.email) <> ''
            """,
            (since,),
        )
        for r in cur.fetchall():
            out[str(r["sb"])] = r["email"]
        # (B) app-created with unknown shiftboard id
        cur.execute(
            """
            SELECT v.shiftboard_id AS sb, LOWER(v.email) AS email
            FROM op_volunteers v
            WHERE v.delete_volunteer = 0
              AND v.email IS NOT NULL AND v.email <> ''
              AND v.created_at >= %s
              AND NOT EXISTS (SELECT 1 FROM sb_pinfo p WHERE p.shiftboard_id = v.shiftboard_id)
            """,
            (since,),
        )
        for r in cur.fetchall():
            out.setdefault(str(r["sb"]), r["email"])
    return out


def emails_for(db, sbs: set[str]) -> dict[str, str]:
    """{shiftboard_id: address}: the app email, else the current Shiftboard one."""
    if not sbs:
        return {}
    out: dict[str, str] = {}
    ids = sorted(sbs)
    marks = ",".join(["%s"] * len(ids))
    with db.cursor() as cur:
        cur.execute(
            "SELECT shiftboard_id AS sb, LOWER(TRIM(email)) AS email FROM sb_pinfo"
            f" WHERE valid_to IS NULL AND email <> '' AND shiftboard_id IN ({marks})",
            ids,
        )
        out.update({str(r["sb"]): r["email"] for r in cur.fetchall()})
        cur.execute(
            "SELECT shiftboard_id AS sb, LOWER(TRIM(email)) AS email FROM op_volunteers"
            " WHERE delete_volunteer = 0 AND email IS NOT NULL AND email <> ''"
            f" AND shiftboard_id IN ({marks})",
            ids,
        )
        out.update({str(r["sb"]): r["email"] for r in cur.fetchall()})  # app wins
    return out


def history_volunteers(db, first_year: int, last_year: int) -> dict[str, str]:
    """Everyone with a shift in burn years [first_year, last_year] (op_shift_history)."""
    with db.cursor() as cur:
        cur.execute(
            "SELECT DISTINCT shiftboard_id AS sb FROM op_shift_history"
            " WHERE shiftboard_id > 0 AND is_placeholder = 0 AND burn_year BETWEEN %s AND %s",
            (first_year, last_year),
        )
        return emails_for(db, {str(r["sb"]) for r in cur.fetchall()})


def role_holders(db, role_ids) -> set[str]:
    marks = ",".join(["%s"] * len(role_ids))
    with db.cursor() as cur:
        cur.execute(
            "SELECT DISTINCT shiftboard_id AS sb FROM op_volunteer_roles"
            f" WHERE remove_role = 0 AND role_id IN ({marks})",
            list(role_ids),
        )
        return {str(r["sb"]) for r in cur.fetchall()}


def all_addresses(db, sbs: set[str]) -> set[str]:
    """Every address these people have had (Shiftboard history + app)."""
    if not sbs:
        return set()
    ids = sorted(sbs)
    marks = ",".join(["%s"] * len(ids))
    with db.cursor() as cur:
        cur.execute(
            f"SELECT LOWER(TRIM(email)) AS email FROM sb_pinfo WHERE shiftboard_id IN ({marks})"
            f" UNION SELECT LOWER(TRIM(email)) FROM op_volunteers WHERE shiftboard_id IN ({marks})",
            ids + ids,
        )
        return {r["email"] for r in cur.fetchall() if r["email"]}


def excluded(db) -> tuple[set[str], set[str]]:
    """(shiftboard_ids, every address they've had) never to be on a list.

    App accounts: DoNotContact or NoLogin role (Shiftboard flags ignored).
    Not in the app: Shiftboard Receives Email / Receives Notifications = No.
    """
    with db.cursor() as cur:
        cur.execute("SELECT shiftboard_id AS sb FROM op_volunteers WHERE delete_volunteer = 0")
        app = {str(r["sb"]) for r in cur.fetchall()}
        cur.execute(
            "SELECT shiftboard_id AS sb FROM sb_pinfo WHERE valid_to IS NULL"
            " AND (receives_email = 'No' OR receives_notifications = 'No')"
        )
        sb_no = {str(r["sb"]) for r in cur.fetchall()} - app
    sbs = (role_holders(db, (DNC_ROLE, NOLOGIN_ROLE)) & app) | sb_no
    return sbs, all_addresses(db, sbs)


def open_sheet():
    cred_file = os.environ["GOOGLE_CREDENTIALS_FILE"]
    sheet_id = os.environ["MAILLIST_SHEET_ID"]
    creds = Credentials.from_service_account_file(
        cred_file, scopes=["https://www.googleapis.com/auth/spreadsheets"]
    )
    return gspread.authorize(creds).open_by_key(sheet_id).worksheet(SHEET_TAB)


def sheet_rows(rows: list[list[str]]):
    """(add, pending_remove, sb_by_email, funcs): add = group -> {(sb, email)} of add
    rows; pending_remove = {(group, email)} remove rows not yet done; funcs = every
    function name seen."""
    # header: Date, function, email, groupname, shiftboard, done
    add: dict[str, set[tuple[str, str]]] = {}
    pending_remove: set[tuple[str, str]] = set()
    sb_by_email: dict[str, str] = {}
    funcs: set[str] = set()
    for r in rows[1:]:
        if len(r) < 5:
            continue
        func, email, group, sb = r[1].strip(), r[2].strip().lower(), r[3].strip(), r[4].strip()
        done = len(r) > 5 and r[5].strip()
        funcs.add(func)
        if sb and email:
            sb_by_email.setdefault(email, sb)
        if func == ADD_FUNC:
            add.setdefault(group.lower(), set()).add((sb, email))
        elif func == REMOVE_FUNC and not done:
            pending_remove.add((group.lower(), email))
    return add, pending_remove, sb_by_email, funcs


def main() -> int:
    from groups_sync import group_members, session

    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true", help="report, don't write")
    args = ap.parse_args()

    db = get_db()
    try:
        year = current_burn_year(db)
        vol_group = f"CensusVolunteers{year}@burningman.org"
        last_group = f"CensusVolunteers{year - 1}@burningman.org"
        vol_win = (burn_end(year - 1), burn_end(year))
        today = dt.date.today()
        since = new_since(today)
        log.info("burn year=%s | volunteers window=%s | new since=%s", year, vol_win, since)

        should = {
            vol_group: volunteers_with_shift(db, vol_win[0], vol_win[1]),
            last_group: history_volunteers(db, year - 1, year - 1),
            OVERALL_GROUP: history_volunteers(db, year - OVERALL_YEARS + 1, year),
            NEW_GROUP: new_volunteers(db, since),
            CAMPERS_GROUP: emails_for(db, role_holders(db, CAMP_ROLES)),
        }
        campers_keep = all_addresses(db, set(should[CAMPERS_GROUP]))
        ex_sb, ex_em = excluded(db)
        for group in should:
            should[group] = {
                sb: em for sb, em in should[group].items() if sb not in ex_sb and em not in ex_em
            }
    finally:
        db.close()

    ws = open_sheet()
    add_rows, pending_remove, sb_by_email, funcs = sheet_rows(ws.get_all_values())
    reset_func = RESET_FUNC.format(year=since.year)
    # Due from the Saturday before gates open, for a week (covers a missed cron run;
    # never fires retroactively for a past year).
    reset_due = (today - since).days >= -1 and (today - since).days < 6 and reset_func not in funcs
    s = session()

    now = dt.datetime.now().strftime("%B %-d, %Y at %I:%M%p")
    to_append: list[list[str]] = []
    for group, members in should.items():
        got = group_members(s, group)
        if got is None:  # group missing / unreadable: don't guess, retry next run
            log.warning("%s: can't read members, skipped this run", group)
            continue
        in_group, managers = got
        if group == NEW_GROUP and reset_due:
            # Annual reset: everyone but owners/managers comes off; adds wait a run.
            gone = sorted(in_group - managers)
            to_append += [[now, reset_func, em, group, sb_by_email.get(em, ""), ""] for em in gone]
            log.info("%s: annual reset, %d to remove", group, len(gone))
            continue
        on_sheet = {em for _, em in add_rows.get(group.lower(), ())}
        adds = removes = 0
        for sb, email in members.items():
            if email in on_sheet or email in in_group:
                continue
            to_append.append([now, ADD_FUNC, email, group, sb, ""])
            adds += 1
        drop = in_group & ex_em
        # Mew 2026-12-15: last burn's campers stay on through the off-season; drop
        # people without a camp role only Feb..Aug (reviewed remove rows).
        if group == CAMPERS_GROUP and 2 <= today.month <= 8:
            drop |= in_group - managers - campers_keep
        for email in sorted(drop):
            if (group.lower(), email) not in pending_remove:
                to_append.append([now, REMOVE_FUNC, email, group, sb_by_email.get(email, ""), ""])
                removes += 1
        log.info(
            "%s: should=%d in_group=%d to_add=%d to_remove=%d",
            group,
            len(members),
            len(in_group),
            adds,
            removes,
        )

    if not to_append:
        log.info("nothing to add — sheet already current.")
        return 0

    if args.dry_run:
        log.info("DRY RUN — would append %d rows (addresses not logged)", len(to_append))
        return 0

    ws.append_rows(to_append, value_input_option="RAW")
    log.info("appended %d pending rows.", len(to_append))
    return 0


def _selftest() -> None:
    d = dt.date
    assert new_since(d(2026, 12, 15)) == d(2026, 8, 30)  # Mew 2026-12-14
    assert new_since(d(2027, 8, 27)) == d(2026, 8, 30)  # Friday before: still last year
    assert new_since(d(2027, 8, 28)) == d(2027, 8, 29)  # Saturday before: switches
    assert gates_open(2027) - dt.timedelta(days=1) == d(2027, 8, 28)


if __name__ == "__main__":
    if sys.argv[1:] == ["selftest"]:
        _selftest()
        sys.exit(print("ok"))
    sys.exit(main())
