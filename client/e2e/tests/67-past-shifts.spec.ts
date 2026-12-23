import { readFile } from "fs/promises";

import { test, expect, type APIRequestContext } from "@playwright/test";

import {
  cleanupAllTestData,
  closePool,
  getPool,
  insertFullShift,
  insertVolunteer,
  insertVolunteerShift,
} from "../helpers/db";
import { buildSessionCookieHeader } from "../helpers/session";
import {
  FUTURE_SHIFT,
  makeTestVolunteer,
  signInAsBuiltinAdmin,
} from "../fixtures/test-data";

// #111: the list of one volunteer's past shifts, from the permanent record
// plus past shifts it does not hold yet.
const volunteer = makeTestVolunteer({
  shiftboardId: 9_000_670,
  playaName: "E2E Old Hand",
  worldName: "Old Hand",
  email: "e2e-old-hand@test.local",
  passcode: "6700",
});
const other = makeTestVolunteer({
  shiftboardId: 9_000_671,
  playaName: "E2E Nosy",
  worldName: "No Sy",
  email: "e2e-nosy@test.local",
  passcode: "6710",
});
const PAST = {
  ...FUTURE_SHIFT,
  categoryId: 9_000_672,
  categoryName: "E2E History Category",
  shiftNameId: 9_000_673,
  shiftName: "E2E Lately",
  shiftTimesId: 9_000_674,
  positionTypeId: 9_000_675,
  positionName: "E2E Recent Sampler",
  timePositionId: 9_000_676,
  startTime: "2025-11-15 10:00",
  endTime: "2025-11-15 12:30",
};
const ADMIN = 1;

const get = (request: APIRequestContext, url: string, as: number) =>
  request.get(url, { headers: { cookie: buildSessionCookieHeader(as) } });
const cleanup = async () => {
  await getPool().execute(
    "DELETE FROM op_shift_history WHERE shiftboard_id = ?",
    [volunteer.shiftboardId]
  );
  await cleanupAllTestData();
};

test.describe("a volunteer's past shifts (#111)", () => {
  test.beforeAll(async () => {
    await cleanup();
    await insertVolunteer(volunteer);
    await insertVolunteer(other);
    await insertFullShift(PAST);
    // signed up, never checked in
    await insertVolunteerShift(volunteer.shiftboardId, PAST.timePositionId);
    await getPool().execute(
      `INSERT INTO op_shift_history
         (source, source_id, burn_year, shiftboard_id, date, start_time,
          end_time, hours, department, shift_name, position, shift_key, csp,
          checked_in, review_notes, shift_category)
       VALUES ('legacy', 9000670, 2019, ?, '2019-08-27', '2019-08-27 08:00',
          '2019-08-27 14:00', 6, 'Sampling', 'E2E Long Ago', 'Sampler',
          'e2e-670', 6, TRUE, 'private e2e review', 'Gate Sampling')`,
      [volunteer.shiftboardId]
    );
  });

  test.afterAll(async () => {
    await cleanup();
    await closePool();
  });

  test("owner and admin see it, others do not, without review notes", async ({
    request,
  }) => {
    const url = `/api/volunteers/${volunteer.shiftboardId}/history`;
    expect((await get(request, url, other.shiftboardId)).status()).toBe(403);

    const res = await get(request, url, volunteer.shiftboardId);
    expect(res.status()).toBe(200);
    expect(await res.text()).not.toContain("private e2e review");
    const { name, shiftList } = await res.json();
    expect(name).toBe(volunteer.playaName);
    expect(shiftList).toMatchObject([
      {
        burnYear: 2026,
        date: "2025-11-15",
        shiftName: PAST.shiftName,
        position: PAST.positionName,
        hours: 2.5,
        checkedIn: false,
      },
      {
        burnYear: 2019,
        date: "2019-08-27",
        startTime: "2019-08-27 08:00",
        endTime: "2019-08-27 14:00",
        shiftName: "E2E Long Ago",
        checkedIn: true,
      },
    ]);
    expect((await get(request, url, ADMIN)).status()).toBe(200);

    // the sidebar numbers come from the same rows: only attended ones count
    const stats = await (
      await get(
        request,
        `/api/volunteers/${volunteer.shiftboardId}/stats`,
        ADMIN
      )
    ).json();
    expect(stats).toMatchObject({
      past: 2,
      firstYear: 2019,
      years: 1,
      shifts: 1,
      sampling: 1,
    });
  });

  test("an admin opens it from the volunteer page and downloads a CSV", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await signInAsBuiltinAdmin(page);
    await page.goto(`/volunteers/${volunteer.shiftboardId}/info`);
    await page.getByRole("link", { name: "Past shifts" }).click();
    await expect(page.getByText("E2E Long Ago")).toBeVisible({
      timeout: 30_000,
    });
    await expect(page.getByText(PAST.shiftName)).toBeVisible();

    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: /download csv/i }).click();
    const file = await download;
    expect(file.suggestedFilename()).toBe(
      "census-past-shifts-E2E-Old-Hand.csv"
    );
    const csv = await readFile(await file.path(), "utf8");
    expect(csv).toContain('"Season","Date","Time","Shift","Position"');
    expect(csv).toContain('"2019","2019-08-27","08:00 - 14:00","E2E Long Ago"');
    expect(csv).not.toContain("private e2e review");
    expect(csv).not.toContain(volunteer.email);
  });
});
