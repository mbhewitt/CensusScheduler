import { expect, test } from "@playwright/test";

import {
  assignRole,
  cleanupAllTestData,
  closePool,
  deleteRole,
  getPool,
  insertFullShift,
  insertRole,
  insertVolunteer,
  insertVolunteerShift,
  type TestShiftSetup,
} from "../helpers/db";
import { buildSessionCookieHeader } from "../helpers/session";
import {
  makeTestVolunteer,
  ROLE_BEHAVIORAL_STANDARDS_ID,
  signInAs,
} from "../fixtures/test-data";

// P35: who has finished which course, and who is signed up for a shift whose
// position needs a course they haven't finished (training:progress).
const ROLE = 9860001;
const COORDINATOR_ROLE = 2000052; // VolunteerCoordinator, granted by migration
const COURSE = "E2E Pond Safety";
const ID = {
  coordinator: 9860103,
  done: 9860102,
  plain: 9860104,
  todo: 9860101,
};

const volunteer = (shiftboardId: number, playaName: string) =>
  makeTestVolunteer({
    email: `e2e-${shiftboardId}@test.local`,
    passcode: "0000",
    playaName,
    shiftboardId,
    worldName: `World ${shiftboardId}`,
  });

const shift = (n: number, name: string, date: string): TestShiftSetup => ({
  categoryId: 9860010,
  categoryName: "E2E Progress Category",
  department: "E2E",
  endTime: `${date} 14:00`,
  positionName: "E2E Duck Counter",
  positionTypeId: 9860020,
  shiftName: name,
  shiftNameId: 9860030 + n,
  shiftTimesId: 9860040 + n,
  slots: 5,
  startTime: `${date} 10:00`,
  timePositionId: 9860050 + n,
});
const later = shift(1, "E2E Later Pond", "2099-08-31");
const sooner = shift(2, "E2E Sooner Pond", "2099-08-30");
const past = shift(3, "E2E Past Pond", "2020-08-30");
const shifts = [later, sooner, past];

const as = (id: number) => ({ cookie: buildSessionCookieHeader(id) });

const clean = async () => {
  // before the positions: the link holds a foreign key on the position type
  await getPool().execute(
    "DELETE FROM op_position_trainings WHERE position_type_id = ?",
    [later.positionTypeId]
  );
  await getPool().execute("DELETE FROM op_trainings WHERE training_name = ?", [
    COURSE,
  ]);
  // the test shifts and volunteers (all ids are in the test range)
  await cleanupAllTestData();
  await deleteRole(ROLE);
};

test.describe.serial("training progress (P35)", () => {
  test.beforeAll(async () => {
    await clean();
    await insertVolunteer(volunteer(ID.todo, "E2E Todo"));
    await insertVolunteer(volunteer(ID.done, "=E2E Done"));
    await insertVolunteer(volunteer(ID.coordinator, "E2E Coordinator"));
    await insertVolunteer(volunteer(ID.plain, "E2E Plain"));
    await insertRole(ROLE, "E2EPondSafetyComplete");
    await assignRole(ID.done, ROLE);
    // signed, or the UI sends the coordinator to sign it first
    await assignRole(ID.coordinator, ROLE_BEHAVIORAL_STANDARDS_ID);
    await assignRole(ID.coordinator, COORDINATOR_ROLE);
    for (const s of shifts) await insertFullShift(s);
    const [training] = await getPool().execute(
      `INSERT INTO op_trainings (training_name, role_id, code, url, create_training)
       VALUES (?, ?, 'E2EPOND', '', 1)`,
      [COURSE, ROLE]
    );
    await getPool().execute(
      `INSERT INTO op_position_trainings (position_type_id, training_id)
       VALUES (?, ?)`,
      [later.positionTypeId, (training as { insertId: number }).insertId]
    );
    for (const s of shifts)
      await insertVolunteerShift(ID.todo, s.timePositionId);
    await insertVolunteerShift(ID.done, sooner.timePositionId);
  });

  test.afterAll(async () => {
    await clean();
    await closePool();
  });

  test("only training:progress sees it; missing is upcoming, soonest first", async ({
    request,
  }) => {
    const url = "/api/training/progress";
    expect((await request.get(url)).status()).toBe(401);
    for (const u of [url, `${url}?csv=completed`]) {
      const res = await request.get(u, { headers: as(ID.plain) });
      expect(res.status(), u).toBe(403);
    }

    const get = async (query = "") => {
      const res = await request.get(url + query, {
        headers: as(ID.coordinator),
      });
      expect(res.status()).toBe(200);
      const body = await res.json();
      const mine = (rows: { course: string }[]) =>
        rows.filter((r) => r.course === COURSE);
      return {
        completed: mine(body.completed),
        missing: mine(body.missing),
      };
    };
    const now = await get();
    expect(now.missing).toMatchObject([
      { name: "E2E Todo", shift: "E2E Sooner Pond" },
      { name: "E2E Todo", shift: "E2E Later Pond" },
    ]);
    expect(now.completed).toMatchObject([
      {
        name: "=E2E Done",
        recorded: expect.stringMatching(/^\d{4}-\d\d-\d\d$/),
      },
    ]);
    expect((await get("?past=1")).missing).toHaveLength(3);

    const csv = await request.get(`${url}?csv=completed`, {
      headers: as(ID.coordinator),
    });
    expect(csv.headers()["content-disposition"]).toContain(
      "training-completed.csv"
    );
    const text = await csv.text();
    expect(text).toContain("course,name,shiftboardId,recorded");
    // a name can't become a spreadsheet formula
    expect(text).toContain(`${COURSE},'=E2E Done,${ID.done},`);
  });

  test("the page lists them and links the download", async ({ page }) => {
    await signInAs(page, volunteer(ID.coordinator, "E2E Coordinator"));
    await page.goto("/training-progress");
    await page.getByRole("button", { name: "Open menu" }).click();
    await expect(
      page.getByRole("link", { name: "Training progress" })
    ).toBeVisible();
    await page.keyboard.press("Escape");
    const waiting = page.getByRole("table", {
      name: "Signed up without the course",
    });
    await expect(
      waiting.getByRole("row").filter({ hasText: "E2E Sooner Pond" })
    ).toContainText("E2E Todo");
    await expect(page.getByText("E2E Past Pond")).toHaveCount(0);
    await page.getByLabel("Include past shifts").check();
    await expect(waiting.getByText("E2E Past Pond")).toBeVisible();

    await page.getByRole("combobox", { name: "Course" }).click();
    await page.getByRole("option", { name: COURSE }).click();
    await expect(page.getByRole("table", { name: "Completed" })).toContainText(
      "=E2E Done"
    );
    await expect(
      page.getByRole("link", { name: "Download CSV" }).last()
    ).toHaveAttribute("href", /csv=completed&course=\d+/);
  });
});
