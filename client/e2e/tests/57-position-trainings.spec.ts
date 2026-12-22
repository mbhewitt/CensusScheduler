import { expect, test } from "@playwright/test";

import {
  ADMIN_VOLUNTEER,
  ROLE_BEHAVIORAL_STANDARDS_ID,
  ROLE_SUPER_ADMIN_ID,
  makeTestVolunteer,
  publishDrafts,
  signInAs,
} from "../fixtures/test-data";
import {
  assignRole,
  cleanupAllTestData,
  closePool,
  getPool,
  insertVolunteer,
} from "../helpers/db";
import { buildSessionCookieHeader } from "../helpers/session";

// #534: a position's required trainings are managed from the position editor.
const volunteer = makeTestVolunteer({
  shiftboardId: 9_000_534,
  playaName: "E2E Trainee",
  worldName: "Train Ee",
  email: "e2e-postrain@test.local",
  passcode: "5340",
});
const NAME = "E2E Training Link Position";
const COURSE = "E2E Position Course";
const COURSE_ID = 9_000_534;
const as = (id: number) => ({ cookie: buildSessionCookieHeader(id) });
const admin = () => as(ADMIN_VOLUNTEER.shiftboardId);

const rows = async (sql: string, values: unknown[]) =>
  (await getPool().query(sql, values))[0] as Record<string, number>[];
const positionId = async () =>
  (
    await rows(
      "SELECT position_type_id AS id FROM op_position_type WHERE position = ?",
      [NAME]
    )
  )[0].id;
const links = () =>
  rows(
    "SELECT delete_position_training AS deleted, changed_by FROM op_position_trainings WHERE training_id = ?",
    [COURSE_ID]
  );
const drop = async () => {
  await getPool().execute(
    "DELETE FROM op_position_trainings WHERE training_id = ?",
    [COURSE_ID]
  );
  await getPool().execute("DELETE FROM op_position_type WHERE position = ?", [
    NAME,
  ]);
  await getPool().execute("DELETE FROM op_trainings WHERE training_id = ?", [
    COURSE_ID,
  ]);
};
const body = (trainingIds?: number[]) =>
  JSON.stringify({
    critical: false,
    details: "",
    endTimeOffset: 0,
    lead: false,
    name: NAME,
    prerequisite: { id: null },
    role: { id: null },
    startTimeOffset: 0,
    trainingIds,
  });

test.describe.serial("position required trainings (#534)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await drop();
    await insertVolunteer(volunteer);
    await insertVolunteer(ADMIN_VOLUNTEER);
    await assignRole(ADMIN_VOLUNTEER.shiftboardId, ROLE_SUPER_ADMIN_ID);
    await assignRole(
      ADMIN_VOLUNTEER.shiftboardId,
      ROLE_BEHAVIORAL_STANDARDS_ID
    );
    await getPool().execute(
      "INSERT INTO op_trainings (training_id, training_name) VALUES (?, ?)",
      [COURSE_ID, COURSE]
    );
  });

  test.afterAll(async () => {
    await drop();
    await cleanupAllTestData();
    await closePool();
  });

  test("API: create, keep, remove, restore and reject links", async ({
    request,
  }) => {
    const created = await request.post("/api/shifts/positions", {
      data: body([COURSE_ID]),
      headers: admin(),
    });
    expect(created.status()).toBe(201);
    expect(await links()).toEqual([
      { deleted: 0, changed_by: ADMIN_VOLUNTEER.shiftboardId },
    ]);

    const url = `/api/shifts/positions/${await positionId()}`;
    const patch = async (ids?: number[], headers = admin()) =>
      (await request.patch(url, { data: body(ids), headers })).status();
    const current = async () =>
      (await (await request.get(url, { headers: admin() })).json()).trainingIds;

    // a caller that doesn't send the field leaves the links alone
    expect(await patch(undefined)).toBe(200);
    expect(await current()).toEqual([COURSE_ID]);
    expect(await patch([])).toBe(200);
    expect(await current()).toEqual([]);
    expect(await patch([COURSE_ID])).toBe(200);
    expect(await current()).toEqual([COURSE_ID]);
    expect(await patch([123_456_789])).toBe(400);
    expect(await patch([], as(volunteer.shiftboardId))).toBe(403);
    expect(await current()).toEqual([COURSE_ID]);
    expect(await patch([])).toBe(200);
  });

  test("UI: pick a required training, publish, see it again", async ({
    page,
  }) => {
    const id = await positionId();
    await signInAs(page, ADMIN_VOLUNTEER);
    await page.goto(`/shifts/positions/update/${id}`);
    await page.getByRole("combobox", { name: "Required trainings" }).click();
    await page.getByRole("option", { name: COURSE }).click();
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Update shift position" }).click();
    await page.waitForURL(/\/shifts\/positions$/);
    await publishDrafts(page);
    expect((await links())[0].deleted).toBe(0);

    await page.goto(`/shifts/positions/update/${id}`);
    await expect(
      page.getByRole("combobox", { name: "Required trainings" })
    ).toHaveText(COURSE);
  });
});
