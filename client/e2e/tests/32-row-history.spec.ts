import { expect, test } from "@playwright/test";

import { makeTestVolunteer } from "../fixtures/test-data";
import {
  closePool,
  deleteVolunteer,
  getPool,
  insertVolunteer,
} from "../helpers/db";

// #620: migration 024 turns on MariaDB system versioning. CI applies
// migrations with errors ignored, so this fails if it silently didn't.
const volunteer = makeTestVolunteer({
  shiftboardId: 9_000_700,
  playaName: "E2E History",
  worldName: "History Tester",
  email: "e2e-history@test.local",
  passcode: "7070",
});

test.describe("row history (#620)", () => {
  test.afterAll(async () => {
    await deleteVolunteer(volunteer.shiftboardId);
    await closePool();
  });

  test("record tables keep every version", async () => {
    const db = getPool();
    const [tables] = await db.query(
      "SELECT table_name AS t FROM information_schema.tables WHERE table_schema = DATABASE() AND table_type = 'SYSTEM VERSIONED'"
    );
    const versioned = (tables as { t: string }[]).map((r) => r.t);
    for (const t of [
      "op_volunteers",
      "op_volunteer_shifts",
      "op_volunteer_roles",
      "op_shift_times",
    ]) {
      expect(versioned).toContain(t);
    }

    await insertVolunteer(volunteer);
    await db.execute(
      "UPDATE op_volunteers SET location = 'E2E camp' WHERE shiftboard_id = ?",
      [volunteer.shiftboardId]
    );
    const [rows] = await db.query(
      "SELECT location FROM op_volunteers FOR SYSTEM_TIME ALL WHERE shiftboard_id = ? ORDER BY ROW_START",
      [volunteer.shiftboardId]
    );
    expect((rows as { location: string }[]).map((r) => r.location)).toEqual([
      volunteer.location ?? "",
      "E2E camp",
    ]);
  });
});
