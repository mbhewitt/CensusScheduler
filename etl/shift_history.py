#!/usr/bin/env python3
"""Build the permanent shift record (#759, roadmap item 2, Mew 2026-11-29).

Writes op_shift_history (one row per volunteer per signup) and
op_shift_time_stats (one row per shift time) for every finalized burn year.

Sources, all on one MySQL/MariaDB server (SRC_MYSQL_* in secrets/etl.env):
  --legacy-db   the old Census DB: shiftboard2 + subject_category +
                review_notes + bm_dates + shiftboard_pinfo. Wins for <= 2025.
  --app-dump Y=DB  one season's post-playa op_ tables (OnPlayaData/server).
                Adds what sb2 lacks: on-playa signups Shiftboard never had
                (made-up ids linked to the real person where possible), and
                check-in/review evidence.
  --sb-shifts DB  prod's sb_shifts mirror: Shiftboard signups newer than the
                legacy dump (2026 off-playa meetings), read like shiftboard2.

Rules (Mew 2026-11-29):
  - unfilled slots (shiftboard_id 0, qty = open slots) are not signups; they
    count in stats only
  - check-in: sb2 noshow 'Yes' = not checked in, else checked in; if the app
    copy disagrees, they get the credit
  - CSP: full day (00:00-00:00) = 8; else the points as recorded (0 is valid);
    none recorded = on-playa hours, 0 off-playa
  - score 2..4: legacy 0-5 -> 2, 7 -> 3, 10 -> 4; app 1/2 -> 2, 3 -> 3, 4/5 -> 4
  - burn_year: after Labor Day + 7 counts toward the next burn
  - playa name: sb2 has none, so today's pinfo name, flagged name_is_current

Run:
    python shift_history.py build --legacy-db legacy \
        --app-dump 2024=app2024 --app-dump 2025=app2025 --app-dump 2026=prod \
        --sb-shifts prod --out-db hist [--max-year 2026] [--dry-run]
    python shift_history.py selftest
"""

from __future__ import annotations

import argparse
import datetime as dt
import html
import logging
import os
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path

import pymysql
from dotenv import load_dotenv

from erased import anonymise, erased_ids

HERE = Path(__file__).resolve().parent
load_dotenv(HERE / "secrets" / "etl.env")

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s: %(message)s")
log = logging.getLogger("shift_history")

DEPARTMENT_MAP = {"ConDecon": "SetupStrike", "ITTech": "Tech"}
SUBCATEGORY_NAMES = {
    "AirportSampling": "Airport Sampling", "Art": "Art", "BxBSampling": "BxB Sampling",
    "Construction": "Construction", "DataAnalysis": "Data Analysis", "DataBash": "Data Bash",
    "DataDisseminator": "Data Dissemination", "DataEntry": "Data Entry",
    "DecomSampling": "Decom Sampling", "Deconstruction": "Deconstruction",
    "GateSampling": "Gate Sampling", "ITTech": "IT Tech", "LabHost": "Lab Hosting",
    "LabHostTraining": "Lab Host Training", "LabLeadTraining": "Lab Lead Training",
    "Meeting": "Meeting", "PopUpLabHost": "Pop Up Lab Hosting",
    "RandomSamplingTraining": "Random Sampling Training",
    "ShiftLeadTraining": "Shift Lead Training", "Special": "Special",
}
# Subjects missing from subject_category: first keyword hit -> (department,
# category); the row is flagged category_guessed.
GUESSES = [
    ("meeting", "Special", "Meeting"), ("workcation", "Special", "Special"),
    ("sampl", "Sampling", None), ("lab", "OutReach", None),
    ("construct", "SetupStrike", "Construction"), ("setup", "SetupStrike", None),
    ("strike", "SetupStrike", None), ("decon", "SetupStrike", "Deconstruction"),
    ("tyc", "DataEntry", "Data Entry"), ("coat", "DataEntry", "Data Entry"),
    ("data", "DataEntry", "Data Entry"), ("training", "Training", None),
]

# On-playa accounts with a made-up shiftboard_id, linked to the real person
# (Mew 2026-11-29). Found on prod by email; the rest link by new_shiftboard_id
# or a unique email in the legacy profile copy (see resolve_ids).
EXTRA_LINKS = {393095: 848307}
# Never link by email: Rain-Hoper (2025) is their own person whose email
# belongs to someone else's account.
NO_LINK = {511759}

COLUMNS = (
    "source", "source_id", "burn_year", "shiftboard_id", "world_name", "playa_name",
    "name_is_current", "date", "day_name", "start_time", "end_time", "hours",
    "department", "shift_category", "shift_name", "alias", "position", "instance",
    "shift_key", "is_lead", "is_critical", "is_core", "off_playa", "csp", "canceled",
    "checked_in", "penalty_exempt", "raw_score", "score_scale", "score", "review_notes", "details",
    "is_placeholder", "category_guessed", "signed_up_at", "linked_from_id",
)
STATS_COLUMNS = (
    "burn_year", "shift_key", "date", "start_time", "end_time", "shift_name",
    "department", "slots", "filled", "unfilled", "checked_in", "not_checked_in",
    "reviewed",
)


def connect(database: str) -> pymysql.connections.Connection:
    return pymysql.connect(
        host=os.environ["SRC_MYSQL_HOST"],
        port=int(os.environ.get("SRC_MYSQL_PORT", "3306")),
        user=os.environ["SRC_MYSQL_USER"],
        password=os.environ["SRC_MYSQL_PASSWORD"],
        database=database,
        charset="utf8mb4",
        cursorclass=pymysql.cursors.DictCursor,
    )


def query(db, sql: str, args=None) -> list[dict]:
    with db.cursor() as cur:
        cur.execute(sql, args)
        return list(cur.fetchall())


def burn_end(year: int) -> dt.date:
    """Labor Day (first Monday of September) + 7 days."""
    first = dt.date(year, 9, 1)
    return first + dt.timedelta(days=(7 - first.weekday()) % 7 + 7)


def burn_year(day: dt.date) -> int:
    return day.year if day <= burn_end(day.year) else day.year + 1


def fix_text(s: str | None) -> str | None:
    """Trim, and undo UTF-8 read as latin1 ("JosÃ©" -> "José"), up to twice:
    some legacy names were double-encoded."""
    if s is None:
        return None
    s = " ".join(s.split())
    for _ in range(2):
        if not re.search("[ÃÂâ]", s):
            break
        try:
            s = s.encode("cp1252").decode("utf-8")
        except (UnicodeEncodeError, UnicodeDecodeError):
            try:
                s = s.encode("latin1").decode("utf-8")
            except (UnicodeEncodeError, UnicodeDecodeError):
                break
    return s or None


def strip_html(s: str | None) -> str:
    if not s:
        return ""
    s = re.sub(r"<(br|/p|/li|/h\d)\s*/?>", "\n", s, flags=re.I)
    s = html.unescape(re.sub(r"<[^>]+>", "", s))
    return "\n".join(line.strip() for line in s.splitlines() if line.strip())


def parse_span(day: dt.date, text: str | None) -> tuple[dt.datetime, dt.datetime | None, bool]:
    """'14:00 - 18:00' / '2:00PM - 6:00PM' on `day` -> (start, end, full_day).

    An end before the start is past midnight; 00:00 - 00:00 is a full day.
    Unparseable -> (midnight, None, False).
    """
    midnight = dt.datetime.combine(day, dt.time())
    parts = [p.strip().upper().replace(" ", "") for p in (text or "").split("-")]
    if len(parts) != 2:
        return midnight, None, False
    times = []
    for part in parts:
        for fmt in ("%H:%M", "%I:%M%p"):
            try:
                times.append(dt.datetime.strptime(part, fmt).time())
                break
            except ValueError:
                pass
    if len(times) != 2:
        return midnight, None, False
    start = dt.datetime.combine(day, times[0])
    end = dt.datetime.combine(day, times[1])
    if end == start == midnight:
        return start, end + dt.timedelta(days=1), True
    return start, end + dt.timedelta(days=1) if end <= start else end, False


def legacy_score(raw: int | None) -> int | None:
    if raw is None:
        return None
    return 2 if raw <= 5 else 3 if raw <= 7 else 4


def app_score(raw: int | None) -> int | None:
    if not raw:
        return None
    return 2 if raw <= 2 else 3 if raw == 3 else 4


def hours_of(start: dt.datetime, end: dt.datetime | None, full_day: bool) -> float:
    if full_day:
        return 8.0
    return round((end - start).total_seconds() / 3600, 2) if end else 0.0


# ---------------------------------------------------------------- legacy


def load_legacy(db, extra_rows=()) -> tuple[dict, list[dict]]:
    """-> (signups keyed (burn_year, signup id, shiftboard_id), unfilled slots)."""
    cats = {r["subject"].strip().lower(): r for r in query(db, "SELECT * FROM subject_category")}
    reviews = {
        (r["shift_id"], r["shiftboard_id"]): r
        for r in query(db, "SELECT shift_id, shiftboard_id, score, notes, note2 FROM review_notes")
    }
    day_names = {r["date"]: r["datename"] for r in query(db, "SELECT date, datename FROM bm_dates")}
    playa = {
        r["shiftboard_id"]: fix_text(r["playaname"])
        for r in query(db, "SELECT shiftboard_id, playaname FROM shiftboard_pinfo")
    }
    rows = query(
        db,
        """SELECT id, shiftboard_id, date, shift, subject, first_name, last_name,
                  noshow, event_code, details, qty
           FROM shiftboard2 WHERE date > '1000-01-01'""",
    )
    seen = {r["id"] for r in rows}
    rows += [r for r in extra_rows if r["id"] not in seen]
    signups, unfilled = {}, []
    unmatched = Counter()
    for r in rows:
        subject = fix_text(r["subject"]) or ""
        start, end, full_day = parse_span(r["date"], r["shift"])
        cat = cats.get(subject.lower())
        guessed = False
        if cat:
            department = DEPARTMENT_MAP.get(cat["category"], cat["category"]) or "Special"
            category = SUBCATEGORY_NAMES.get(cat["SubCategory"], cat["SubCategory"])
            shift_name = fix_text(cat["shortname"]) or subject
            position = fix_text(cat["position"]) or subject
            off_playa = bool(cat["offPlaya"])
            points = cat["WAPpoints"]
        else:
            unmatched[subject] += 1
            guessed = True
            department, category = next(
                ((d, c) for k, d, c in GUESSES if k in subject.lower()), ("Special", None))
            shift_name = position = subject or "?"
            off_playa = r["date"] not in day_names
            points = None
        hours = hours_of(start, end, full_day)
        csp = 8.0 if full_day else float(points) if points is not None else (
            0.0 if off_playa else hours)
        by = burn_year(r["date"])
        event_code = fix_text(r["event_code"])
        key = (f"L{by}|{event_code}|{r['date']}|{r['shift']}" if event_code
               else f"L{by}|{r['date']}|{r['shift']}|{shift_name}")
        base = {
            "burn_year": by, "date": r["date"], "day_name": day_names.get(r["date"]),
            "start_time": start, "end_time": end, "hours": hours,
            "department": department, "shift_category": category,
            "shift_name": shift_name, "shift_key": key,
        }
        if not r["shiftboard_id"]:
            # one unfilled row per shift position; qty = open slots on it
            unfilled.append({**base, "qty": r["qty"] or 1})
            continue
        rev = reviews.get((r["id"], r["shiftboard_id"])) or {}
        notes = "\n".join(filter(None, (fix_text(rev.get("notes")), fix_text(rev.get("note2")))))
        world = " ".join(filter(None, (fix_text(r["first_name"]), fix_text(r["last_name"]))))
        signups[(by, r["id"], r["shiftboard_id"])] = {
            **base,
            "source": "legacy", "source_id": r["id"], "shiftboard_id": r["shiftboard_id"],
            "world_name": world or None, "playa_name": playa.get(r["shiftboard_id"]),
            "name_is_current": True, "alias": subject or None, "position": position,
            "instance": event_code,
            "is_lead": bool(cat and cat["lead"]), "is_critical": bool(cat and cat["critical"]),
            "is_core": bool(cat and cat["core"]), "off_playa": off_playa, "csp": csp,
            "canceled": False, "checked_in": (r["noshow"] or "").strip() != "Yes",
            "penalty_exempt": False,
            "raw_score": rev.get("score"),
            "score_scale": "legacy0-10" if rev.get("score") is not None else None,
            "score": legacy_score(rev.get("score")), "review_notes": notes or None,
            "details": fix_text(r["details"]),
            "is_placeholder": subject == "" or (cat and cat["shortname"] == "Placeholder")
            or "place holder" in subject.lower(),
            "category_guessed": guessed, "signed_up_at": None, "linked_from_id": None,
        }
    # The same person signed up twice for the same position and time: one row.
    seen, dupes = set(), 0
    for k, v in sorted(signups.items(), key=lambda kv: str(kv[0])):
        sig = (v["shiftboard_id"], v["start_time"], v["alias"])
        if sig in seen:
            del signups[k]
            dupes += 1
        seen.add(sig)
    log.info("legacy: %d signups (%d duplicates dropped), %d unfilled slots, "
             "%d rows with an unknown subject %s", len(signups), dupes, len(unfilled),
             sum(unmatched.values()), dict(unmatched))
    return signups, unfilled


# ---------------------------------------------------------------- app dumps


def has_column(db, table: str, column: str) -> bool:
    return bool(query(db, f"SHOW COLUMNS FROM {table} LIKE %s", (column,)))


def load_app_dump(db, year: int) -> list[dict]:
    """One season's op_ tables -> active signups, shift info included."""
    if has_column(db, "op_volunteer_shifts", "time_position_id"):  # 2025+
        slot = """JOIN op_shift_time_position stp ON stp.time_position_id = vs.time_position_id
                  JOIN op_shift_times st ON st.shift_times_id = stp.shift_times_id
                  JOIN op_position_type pt ON pt.position_type_id = stp.position_type_id"""
        source_id, points = "stp.time_position_id", "stp.sap_points"
    else:  # 2024: signup -> (shift time, shift position)
        slot = """JOIN op_shift_times st ON st.shift_times_id = vs.shift_times_id
                  JOIN op_shift_position sp ON sp.shift_position_id = vs.shift_position_id
                  JOIN op_position_type pt ON pt.position_type_id = sp.position_type_id
                  LEFT JOIN op_shift_time_position stp
                    ON stp.shift_times_id = st.shift_times_id
                   AND stp.shift_position_id = sp.shift_position_id"""
        source_id = "st.shift_times_id * 1000 + sp.shift_position_id"
        points = "COALESCE(stp.sap_points, sp.wap_points)"
    canceled = "st.canceled" if has_column(db, "op_shift_times", "canceled") else "0"
    # migration 037: a rescheduled shift's not-checked-in costs nothing
    moved = ("st.rescheduled_at IS NOT NULL"
             if has_column(db, "op_shift_times", "rescheduled_at") else "0")
    # noshow '' = checked in until migration 029 replaced it with checked_in
    checked = ("vs.checked_in" if has_column(db, "op_volunteer_shifts", "checked_in")
               else "COALESCE(vs.noshow, 'X') = ''")
    signed = "vs.signed_up_at" if has_column(db, "op_volunteer_shifts", "signed_up_at") else "NULL"
    rows = query(db, f"""
        SELECT {source_id} AS source_id, vs.shiftboard_id, vs.shiftboard_shift_id,
               vs.add_shift, {checked} AS checked_in, vs.rating, vs.notes, {signed} AS signed_up_at,
               {points} AS points, {canceled} AS canceled,
               {moved} AS penalty_exempt,
               NULLIF(stp.position_alias, '') AS alias, pt.position, pt.`lead`, pt.critical,
               pt.position_details, st.shift_times_id, st.shift_instance,
               CAST(st.start_time AS DATETIME) AS start_time,
               CAST(st.end_time AS DATETIME) AS end_time, st.meal, st.notes AS time_notes,
               st.datename, sn.shift_name, sn.core, sn.off_playa, sn.shift_details,
               sc.shift_category, sc.department, v.playa_name, v.world_name,
               LOWER(TRIM(v.email)) AS email, v.new_shiftboard_id
        FROM op_volunteer_shifts vs
        {slot}
        JOIN op_shift_name sn ON sn.shift_name_id = st.shift_name_id
        LEFT JOIN op_shift_category sc ON sc.shift_category_id = sn.shift_category_id
        LEFT JOIN op_volunteers v ON v.shiftboard_id = vs.shiftboard_id
        WHERE vs.shiftboard_id > 0 AND vs.remove_shift = 0""")
    out = []
    for r in rows:
        start, end = r["start_time"], r["end_time"]
        if burn_year(start.date()) != year:
            continue  # a live copy also holds the next season
        full_day = bool(end) and start.time() == end.time() == dt.time() and end > start
        off_playa = bool(r["off_playa"])
        hours = hours_of(start, end, full_day)
        csp = 8.0 if full_day else float(r["points"]) if r["points"] is not None else (
            0.0 if off_playa else hours)
        details = "\n\n".join(filter(None, (
            strip_html(r["shift_details"]),
            f"Position: {r['alias'] or r['position']}"
            + (f"\n{strip_html(r['position_details'])}" if r["position_details"] else ""),
            f"Meal: {r['meal']}" if r["meal"] else "",
            f"Notes: {strip_html(r['time_notes'])}" if r["time_notes"] else "",
        )))
        out.append({
            "source": "app", "source_id": r["source_id"], "burn_year": year,
            "shiftboard_id": r["shiftboard_id"], "sb_signup_id": r["shiftboard_shift_id"] or 0,
            "add_shift": bool(r["add_shift"]),
            "world_name": fix_text(r["world_name"]), "playa_name": fix_text(r["playa_name"]),
            "name_is_current": False, "date": start.date(), "day_name": r["datename"],
            "start_time": start, "end_time": end, "hours": hours,
            "department": r["department"], "shift_category": r["shift_category"],
            "shift_name": r["shift_name"], "alias": r["alias"], "position": r["position"],
            "instance": r["shift_instance"], "shift_key": f"A{year}|{r['shift_times_id']}",
            "is_lead": bool(r["lead"]), "is_critical": bool(r["critical"]),
            "is_core": bool(r["core"]), "off_playa": off_playa, "csp": csp,
            "canceled": bool(r["canceled"]), "checked_in": bool(r["checked_in"]),
            "penalty_exempt": bool(r["penalty_exempt"]),
            "raw_score": r["rating"] or None,
            "score_scale": "app1-5" if r["rating"] else None, "score": app_score(r["rating"]),
            "review_notes": fix_text(r["notes"]), "details": details or None,
            "is_placeholder": False, "category_guessed": False,
            "signed_up_at": r["signed_up_at"], "linked_from_id": None,
            "email": r["email"] or "", "new_shiftboard_id": r["new_shiftboard_id"] or 0,
        })
    return out


def people_index(db) -> tuple[set[int], dict[str, set[int]]]:
    """Everyone the old Census DB knows, and their ids by email."""
    known = {r["shiftboard_id"] for r in query(
        db, "SELECT shiftboard_id FROM shiftboard_pinfo UNION "
            "SELECT shiftboard_id FROM shiftboard2 WHERE shiftboard_id > 0")}
    emails = defaultdict(set)
    for r in query(db, "SELECT shiftboard_id, LOWER(TRIM(email)) e FROM shiftboard_pinfo"):
        if r["e"]:
            emails[r["e"]].add(r["shiftboard_id"])
    return known, emails


def resolve_ids(app_rows: list[dict], known: set[int], emails: dict) -> Counter:
    """Map made-up on-playa ids to the real person where we can tell."""
    tally = Counter()
    for a in app_rows:
        sid = a["shiftboard_id"]
        if sid in known:
            continue
        by_email = emails.get(a["email"], set()) if sid not in NO_LINK else set()
        real = EXTRA_LINKS.get(sid) or (
            a["new_shiftboard_id"] if a["new_shiftboard_id"] in known else None) or (
            next(iter(by_email)) if len(by_email) == 1 else None)
        if real:
            a["linked_from_id"], a["shiftboard_id"] = sid, real
            tally["linked"] += 1
        else:
            tally["unknown id kept"] += 1
    return tally


def merge_app(signups: dict, app_rows: list[dict], year: int, people) -> Counter:
    """Fold one season's app copy into the legacy signups (legacy wins)."""
    tally = resolve_ids(app_rows, *people)
    by_time = {(r["shiftboard_id"], r["start_time"]): r for r in signups.values()}
    for a in app_rows:
        # same Shiftboard signup, else same person at the same start time
        match = signups.get((burn_year(a["date"]), a["sb_signup_id"], a["shiftboard_id"])) \
            or by_time.get((a["shiftboard_id"], a["start_time"]))
        if match:
            tally["matched"] += 1
            if a["checked_in"] and not match["checked_in"]:
                match["checked_in"] = True  # disagree -> credit (Mew)
                tally["credit given"] += 1
            match["penalty_exempt"] = match["penalty_exempt"] or a["penalty_exempt"]
            if match["raw_score"] is None and a["raw_score"]:
                for k in ("raw_score", "score_scale", "score"):
                    match[k] = a[k]
                tally["app review added"] += 1
            if not match["review_notes"] and a["review_notes"]:
                match["review_notes"] = a["review_notes"]
            if not match["details"]:
                match["details"] = a["details"]
            if not match["signed_up_at"]:
                match["signed_up_at"] = a["signed_up_at"]
        elif not a["sb_signup_id"]:
            # an on-playa signup Shiftboard never had (Mew: the one thing
            # sb2 lacks for <= 2025), kept with its own check-in state
            tally["on-playa signup added"] += 1
            row = {k: v for k, v in a.items()
                   if k not in ("sb_signup_id", "add_shift", "email", "new_shiftboard_id")}
            signups[(row["burn_year"], f"app{row['source_id']}", row["shiftboard_id"])] = row
        else:
            tally["sb2 wins (stale/swapped slot)"] += 1
    log.info("app %d: %s", year, dict(tally))
    return tally


# ---------------------------------------------------------------- stats


def build_stats(signups: dict, unfilled: list[dict]) -> list[dict]:
    stats: dict[tuple, dict] = {}

    def slot(r):
        k = (r["burn_year"], r["shift_key"])
        if k not in stats:
            stats[k] = {c: r.get(c) for c in STATS_COLUMNS[:7]} | dict.fromkeys(
                STATS_COLUMNS[7:], 0)
        return stats[k]

    for r in signups.values():
        s = slot(r)
        s["filled"] += 1
        s["checked_in" if r["checked_in"] else "not_checked_in"] += 1
        s["reviewed"] += r["raw_score"] is not None
    for r in unfilled:
        slot(r)["unfilled"] += r["qty"]
    for s in stats.values():
        s["slots"] = s["filled"] + s["unfilled"]
    return list(stats.values())


# ---------------------------------------------------------------- main


def write(db, signups: dict, stats: list[dict], years: set[int]) -> None:
    marks = ", ".join(["%s"] * len(COLUMNS))
    with db.cursor() as cur:
        # A burn year is loaded whole: replace it, never mix two loads.
        cur.execute(
            f"DELETE FROM op_shift_history WHERE burn_year IN ({', '.join(['%s'] * len(years))})",
            tuple(years))
        cur.execute(
            f"DELETE FROM op_shift_time_stats WHERE burn_year IN ({', '.join(['%s'] * len(years))})",
            tuple(years))
        cur.executemany(
            f"INSERT INTO op_shift_history ({', '.join(COLUMNS)}) VALUES ({marks})",
            [tuple(r[c] for c in COLUMNS) for r in signups.values()])
        cur.executemany(
            f"INSERT INTO op_shift_time_stats ({', '.join(STATS_COLUMNS)}) "
            f"VALUES ({', '.join(['%s'] * len(STATS_COLUMNS))})",
            [tuple(s[c] for c in STATS_COLUMNS) for s in stats])
    db.commit()


def build(args) -> None:
    legacy = connect(args.legacy_db)
    extra = []
    if args.sb_shifts:
        db = connect(args.sb_shifts)
        extra = query(db, """SELECT sb_shift_id AS id, shiftboard_id, date, shift, subject,
                                    NULL AS first_name, NULL AS last_name, noshow,
                                    event_code, NULL AS details, 1 AS qty
                             FROM sb_shifts WHERE shiftboard_id > 0""")
        db.close()
    signups, unfilled = load_legacy(legacy, extra)
    people = people_index(legacy)
    legacy.close()
    for spec in args.app_dump:
        year, name = spec.split("=")
        db = connect(name)
        merge_app(signups, load_app_dump(db, int(year)), int(year), people)
        db.close()
    if args.max_year:
        signups = {k: v for k, v in signups.items() if v["burn_year"] <= args.max_year}
        unfilled = [u for u in unfilled if u["burn_year"] <= args.max_year]
    stats = build_stats(signups, unfilled)
    by_year = defaultdict(Counter)
    for r in signups.values():
        c = by_year[r["burn_year"]]
        c["signups"] += 1
        c["checked_in"] += r["checked_in"]
        c["reviewed"] += r["raw_score"] is not None
        c["placeholder"] += bool(r["is_placeholder"])
        c["guessed"] += r["category_guessed"]
        c["csp"] += r["csp"]
    for y in sorted(by_year):
        log.info("burn %d: %s", y, dict(by_year[y]))
    log.info("total: %d signups, %d people, %d shift times",
             len(signups), len({r["shiftboard_id"] for r in signups.values()}), len(stats))
    if args.dry_run:
        log.info("DRY RUN: nothing written")
        return
    out = connect(args.out_db)
    anonymise(signups.values(), erased_ids(out))  # #209
    write(out, signups, stats, set(by_year) | {s["burn_year"] for s in stats})
    out.close()
    log.info("wrote %d history rows, %d stats rows to %s", len(signups), len(stats), args.out_db)


def selftest() -> None:
    d = dt.date(2025, 8, 30)
    assert parse_span(d, "14:00 - 18:00") == (
        dt.datetime(2025, 8, 30, 14), dt.datetime(2025, 8, 30, 18), False)
    assert parse_span(d, "2:00PM - 6:00PM")[1] == dt.datetime(2025, 8, 30, 18)
    assert parse_span(d, "22:00 - 02:00")[1] == dt.datetime(2025, 8, 31, 2)
    assert parse_span(d, "11:00 AM - 3:00 PM")[1] == dt.datetime(2025, 8, 30, 15)
    assert parse_span(d, "00:00 - 00:00")[2] is True
    assert parse_span(d, "TBD") == (dt.datetime(2025, 8, 30), None, False)
    assert burn_end(2025) == dt.date(2025, 9, 8)  # Labor Day 9/1 + 7
    assert burn_year(dt.date(2025, 9, 8)) == 2025 and burn_year(dt.date(2025, 9, 9)) == 2026
    assert [legacy_score(s) for s in (0, 2, 5, 7, 10)] == [2, 2, 2, 3, 4]
    assert [app_score(s) for s in (1, 2, 3, 4, 5, None)] == [2, 2, 3, 4, 4, None]
    assert fix_text("  JosÃ©  Q ") == "José Q"
    assert fix_text("José".encode().decode("cp1252").encode().decode("cp1252")) == "José"
    assert strip_html("<p>Hi &amp; bye</p><p>2</p>") == "Hi & bye\n2"
    print("selftest ok")


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("cmd", choices=["build", "selftest"])
    ap.add_argument("--legacy-db")
    ap.add_argument("--app-dump", action="append", default=[], metavar="YEAR=DB")
    ap.add_argument("--sb-shifts", metavar="DB")
    ap.add_argument("--out-db")
    ap.add_argument("--max-year", type=int, help="only burn years up to this one")
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()
    if args.cmd == "selftest":
        selftest()
        return 0
    if not args.legacy_db or not (args.out_db or args.dry_run):
        ap.error("build needs --legacy-db and --out-db (or --dry-run)")
    build(args)
    return 0


if __name__ == "__main__":
    sys.exit(main())
