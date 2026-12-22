"""#209: people who had their account deleted in the app (op_account_erasures)
must stay deleted when a Shiftboard mirror or an archive is loaded again. An id
that has an account again is not erased."""

import pymysql

SQL = (
    "SELECT e.shiftboard_id FROM op_account_erasures e "
    "LEFT JOIN op_volunteers v ON v.shiftboard_id = e.shiftboard_id "
    "WHERE v.shiftboard_id IS NULL"
)


def erased_ids(db) -> set[int]:
    """db: a connection to the database being written."""
    with db.cursor(pymysql.cursors.Cursor) as cur:
        try:
            cur.execute(SQL)
        except pymysql.err.ProgrammingError as e:
            if e.args[0] != 1146:  # no such table: migration 090 not run there
                raise
            return set()
        return {int(r[0]) for r in cur.fetchall()}


def forget(rows: list[dict], gone: set[int]) -> None:
    """Shiftboard coverage rows: keep the signup for the counts, not the person."""
    for r in rows:
        if int(r["shiftboard_id"]) in gone:
            r["shiftboard_id"], r["email"] = "0", None


def anonymise(signups, gone: set[int]) -> None:
    """Archive rows (shift_history.py). Each person gets their own negative id,
    so counts of people hold and rows cannot collide on uq_signup."""
    stand_in: dict[int, int] = {}
    for r in signups:
        ids = {r["shiftboard_id"], r.get("linked_from_id")} & gone
        if not ids:
            continue
        r["shiftboard_id"] = stand_in.setdefault(min(ids), -len(stand_in) - 1)
        r["playa_name"] = "Deleted account"
        r["name_is_current"] = 0
        for k in ("world_name", "review_notes", "details", "raw_score",
                  "score_scale", "score", "linked_from_id"):
            r[k] = None


if __name__ == "__main__":  # self-check: python3 erased.py
    cov = [{"shiftboard_id": "7", "email": "a@x"}, {"shiftboard_id": "8", "email": "b@x"}]
    forget(cov, {7})
    assert cov == [{"shiftboard_id": "0", "email": None}, {"shiftboard_id": "8", "email": "b@x"}]
    rows = [{"shiftboard_id": i, "linked_from_id": None, "world_name": "n"} for i in (7, 8, 7, 9)]
    anonymise(rows, {7, 9})
    assert [r["shiftboard_id"] for r in rows] == [-1, 8, -1, -2]
    assert rows[0]["world_name"] is None and rows[1]["world_name"] == "n"
    print("selftest ok")
