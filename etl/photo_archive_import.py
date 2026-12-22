#!/usr/bin/env python3
"""Catalogue the old Census photo archive (#847) without touching it.

Reads a listing of the archive folder, a CSV with the header name,id,path,date
(path = the folders the file is in, "/" between them). It never talks to Drive.
Each picture becomes one proposed row in op_photo_archive, with a year and a
category read from the folder names, for a curator to confirm at
/photos/archive. Rows already there are never changed, so it is safe to run
again on a newer listing.

    python photo_archive_import.py listing.csv --dry-run   # propose, write nothing
    python photo_archive_import.py listing.csv             # MYSQL_* in secrets/etl.env
    python photo_archive_import.py --selftest

--dry-run and --selftest need only the standard library. CI does not run this
file: run --selftest after changing it.
"""

from __future__ import annotations

import argparse
import csv
import datetime as dt
import os
import re
from collections import Counter
from pathlib import Path

PICTURES = (
    ".jpg", ".jpeg", ".png", ".heic", ".heif", ".gif", ".tif", ".tiff",
    ".webp", ".dng", ".cr2", ".nef",
)
FIRST_YEAR = 1986
YEAR = re.compile(r"(?<!\d)(?:19|20)\d\d(?!\d)")
FILLER = re.compile(r"\b(?:census|photos?|pictures?|pics|images?)\b", re.IGNORECASE)


def propose(folders: list[str]) -> tuple[int | None, str]:
    """(year, category) from folder names; the folder nearest the file wins."""
    latest = dt.date.today().year
    year, category, year_done = None, "", False
    for folder in reversed(folders):
        years = {int(y) for y in YEAR.findall(folder) if FIRST_YEAR <= int(y) <= latest}
        if years and not year_done:
            # "2013-2022" names no one year: leave it to the curator
            year, year_done = (years.pop() if len(years) == 1 else None), True
        if not category:
            rest = FILLER.sub(" ", YEAR.sub(" ", folder.replace("_", " ")))
            category = " ".join(re.sub(r"[-()\[\]]+", " ", rest).split())[:64]
    return year, category


def read_listing(lines) -> tuple[list[dict], int]:
    """Proposed rows for the pictures in a listing, and how many weren't pictures."""
    rows, other = [], 0
    for line in csv.DictReader(lines):
        name, drive_id = line["name"].strip(), line["id"].strip()
        if not drive_id or not name.lower().endswith(PICTURES):
            other += 1
            continue
        folders = [p.strip() for p in line["path"].split("/") if p.strip()]
        if folders and folders[-1] == name:
            folders.pop()  # some listings put the file name on the path
        year, category = propose(folders)
        date = (line.get("date") or "")[:10]
        rows.append({
            "drive_id": drive_id,
            "file_name": name[:255],
            "folder_path": "/".join(folders)[:500],
            "file_date": date if re.fullmatch(r"\d{4}-\d\d-\d\d", date) else None,
            "year": year,
            "category": category,
        })
    return rows, other


def write(rows: list[dict]) -> int:
    """Insert the rows not there yet; returns how many were new."""
    import pymysql
    from dotenv import load_dotenv

    load_dotenv(Path(__file__).resolve().parent / "secrets" / "etl.env")
    db = pymysql.connect(
        host=os.environ["MYSQL_HOST"],
        port=int(os.environ.get("MYSQL_PORT", "3306")),
        user=os.environ["MYSQL_USER"],
        password=os.environ["MYSQL_PASSWORD"],
        database=os.environ["MYSQL_DATABASE"],
        # RDS requires TLS; MYSQL_SSL=0 is for a local server without it
        ssl=None if os.environ.get("MYSQL_SSL") == "0" else {"ssl": {}},
        charset="utf8mb4",
    )
    with db, db.cursor() as cur:
        # a row already there is not touched at all: even a no-op update would
        # add a history row to this system-versioned table
        cur.execute("SELECT drive_id FROM op_photo_archive")
        have = {drive_id for (drive_id,) in cur.fetchall()}
        new = list({r["drive_id"]: r for r in rows if r["drive_id"] not in have}.values())
        if new:
            cur.executemany(
                """INSERT INTO op_photo_archive
                     (drive_id, file_name, folder_path, file_date, year, category)
                   VALUES (%(drive_id)s, %(file_name)s, %(folder_path)s,
                     %(file_date)s, %(year)s, %(category)s)""",
                new,
            )
        db.commit()
    return len(new)


def selftest() -> None:
    assert propose(["2019 Census Photos", "Gate_Sampling"]) == (2019, "Gate Sampling")
    assert propose(["Archive 2013-2022", "Lab"]) == (None, "Lab")
    assert propose(["2013-2022", "2015", "Census photos"]) == (2015, "")
    assert propose(["misc"]) == (None, "misc")
    assert propose(["100CANON", "2099"]) == (None, "100CANON")
    listing = [
        "name,id,path,date",
        "a.JPG,synthetic-1,2018/Art Tour,2018-09-02T10:00:00Z",
        "b.heic,synthetic-2,2018/Art Tour/b.heic,not a date",
        "notes.docx,synthetic-3,2018,2018-09-02",
    ]
    rows, other = read_listing(listing)
    assert other == 1 and len(rows) == 2
    assert [r["folder_path"] for r in rows] == ["2018/Art Tour"] * 2
    assert rows[0] == {
        "drive_id": "synthetic-1", "file_name": "a.JPG", "folder_path": "2018/Art Tour",
        "file_date": "2018-09-02", "year": 2018, "category": "Art Tour",
    }
    assert rows[1]["file_date"] is None
    print("selftest ok")


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("listing", nargs="?", help="CSV: name,id,path,date")
    ap.add_argument("--dry-run", action="store_true", help="show proposals, write nothing")
    ap.add_argument("--selftest", action="store_true")
    args = ap.parse_args()
    if args.selftest:
        selftest()
        return
    if not args.listing:
        ap.error("give a listing file")
    with open(args.listing, newline="", encoding="utf-8-sig") as f:
        rows, other = read_listing(f)
    for (folder, year, category), n in sorted(
        Counter((r["folder_path"], r["year"], r["category"]) for r in rows).items(),
        key=lambda item: item[0][0],
    ):
        print(f"{n:6}  year={year or '?'}  category={category or '?'}  {folder or '(top)'}")
    unknown = sum(r["year"] is None for r in rows)
    print(f"{len(rows)} pictures, {unknown} with no year, {other} other files left out")
    if args.dry_run:
        print("dry run: nothing written")
        return
    print(f"{write(rows)} new rows")


if __name__ == "__main__":
    main()
