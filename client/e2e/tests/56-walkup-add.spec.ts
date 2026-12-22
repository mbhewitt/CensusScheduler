import { expect, type Page, request, test } from "@playwright/test";

import {
  assignRole,
  cleanupAllTestData,
  closePool,
  deleteVolunteerShift,
  getPool,
  insertFullShift,
  insertVolunteer,
  insertVolunteerShift,
} from "../helpers/db";
import {
  ADMIN_VOLUNTEER,
  CURRENT_SHIFT,
  FUTURE_SHIFT,
  IDS,
  makeTestVolunteer,
  ROLE_ADMIN_ID,
  ROLE_BEHAVIORAL_STANDARDS_ID,
  signInAs,
} from "../fixtures/test-data";
import { buildSessionCookieHeader } from "../helpers/session";

// #972: everyone who holds shift_volunteers:add (migration 045) can add a
// walk-up; the dialog needs nobody's shift list.

// shift times are playa (Pacific) wall time, in the browser as on the tablets
test.use({ timezoneId: "America/Los_Angeles" });

const BASE = 9_000_000;
const NOW = CURRENT_SHIFT; // running: inside the check-in window
const LATER = FUTURE_SHIFT; // a week out: outside it

const person = (shiftboardId: number, playaName: string) =>
  makeTestVolunteer({ shiftboardId, playaName });
const LEAD = person(IDS.volunteer1, "E2E Lead");
const MEMBER = person(IDS.volunteer2, "E2E Member");
const VC = person(BASE + 530, "E2E Coordinator");
const DEPT_VC = person(BASE + 531, "E2E Department");
const MANAGER = person(BASE + 532, "E2E Manager");
const TARGET = person(BASE + 540, "E2E Walkup");
const TRAINED = person(BASE + 541, "E2E Trained");

const TRAINING_CATEGORY = BASE + 500;
const TRAINING_NAME = BASE + 501;
const PAST_TRAINING = BASE + 502;
const OPEN_TRAINING = BASE + 503;
const TRAINEE = BASE + 504;
const PAST_TRAINING_SLOT = BASE + 505;
const OPEN_TRAINING_SLOT = BASE + 506;
const LEAD_TYPE = BASE + 510;
const LEAD_NOW = BASE + 511;
const LEAD_LATER = BASE + 512;
const TRAINED_TYPE = BASE + 520;
const TRAINED_NOW = BASE + 521;
const TRAINED_LATER = BASE + 522;

const as = (shiftboardId: number) =>
  request.newContext({
    baseURL: "http://localhost:3000",
    extraHTTPHeaders: { Cookie: buildSessionCookieHeader(shiftboardId) },
  });

const post = async (
  actor: number,
  timeId: number,
  shiftboardId: number,
  timePositionId: number,
  path = ""
) => {
  const api = await as(actor);
  return api.post(`/api/shifts/${timeId}/volunteers${path}`, {
    data: JSON.stringify({ id: timeId, shiftboardId, timePositionId }),
  });
};

const openDialog = async (page: Page, shiftTimesId: number, who: string) => {
  await page.goto(`/shifts/${shiftTimesId}/volunteers`);
  await page.getByRole("button", { name: "Add volunteer" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("combobox", { name: "Volunteer" }).fill(who);
  await page.getByRole("option", { name: new RegExp(who) }).click();
  await dialog.getByRole("combobox", { name: /Position/ }).click();
  await page.getByRole("option", { name: /E2E Trained Position/ }).click();
  return dialog;
};

test.describe("Walk-up add (#972)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    const db = getPool();
    for (const v of [
      LEAD,
      MEMBER,
      VC,
      DEPT_VC,
      MANAGER,
      TARGET,
      TRAINED,
      ADMIN_VOLUNTEER,
    ]) {
      await insertVolunteer(v);
      await assignRole(v.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
    }
    await assignRole(ADMIN_VOLUNTEER.shiftboardId, ROLE_ADMIN_ID);
    await assignRole(VC.shiftboardId, 2000052);
    await assignRole(DEPT_VC.shiftboardId, 2000053);
    await assignRole(MANAGER.shiftboardId, 2000051);
    await insertFullShift(NOW);
    await insertFullShift(LATER);
    await db.query(
      `UPDATE op_shift_times SET
         start_time = DATE_SUB(CONVERT_TZ(NOW(), 'UTC', 'America/Los_Angeles'), INTERVAL 10 MINUTE),
         end_time = DATE_ADD(CONVERT_TZ(NOW(), 'UTC', 'America/Los_Angeles'), INTERVAL 3 HOUR)
       WHERE shift_times_id = ?`,
      [NOW.shiftTimesId]
    );
    await db.query(
      `INSERT INTO op_shift_category (shift_category_id, shift_category, department, create_category)
       VALUES (?, 'E2E Walkup Training', 'Training', 1)`,
      [TRAINING_CATEGORY]
    );
    await db.query(
      `INSERT INTO op_shift_name (shift_name_id, shift_name, shift_category_id, off_playa, delete_shift, create_shift)
       VALUES (?, 'E2E Training', ?, 0, 0, 1)`,
      [TRAINING_NAME, TRAINING_CATEGORY]
    );
    await db.query(
      `INSERT INTO op_shift_times (shift_times_id, shift_name_id, start_time, end_time, remove_shift_time, add_shift_time)
       SELECT ?, ?, DATE_SUB(NOW(), INTERVAL 2 DAY), DATE_SUB(NOW(), INTERVAL 47 HOUR), 0, 1
       UNION ALL
       SELECT ?, ?, DATE_ADD(NOW(), INTERVAL 1 DAY), DATE_ADD(NOW(), INTERVAL 25 HOUR), 0, 1`,
      [PAST_TRAINING, TRAINING_NAME, OPEN_TRAINING, TRAINING_NAME]
    );
    await db.query(
      `INSERT INTO op_position_type (position_type_id, position, \`lead\`, prerequisite_id, create_position)
       VALUES (?, 'E2E Trainee', 0, NULL, 1), (?, 'E2E Walkup Lead', 1, NULL, 1),
         (?, 'E2E Trained Position', 0, ?, 1)`,
      [TRAINEE, LEAD_TYPE, TRAINED_TYPE, TRAINING_CATEGORY]
    );
    await db.query(
      `INSERT INTO op_shift_time_position (time_position_id, shift_times_id, position_type_id, slots, remove_time_position, add_time_position)
       VALUES (?, ?, ?, 9, 0, 1), (?, ?, ?, 9, 0, 1), (?, ?, ?, 2, 0, 1),
         (?, ?, ?, 2, 0, 1), (?, ?, ?, 5, 0, 1), (?, ?, ?, 5, 0, 1)`,
      [
        PAST_TRAINING_SLOT,
        PAST_TRAINING,
        TRAINEE,
        OPEN_TRAINING_SLOT,
        OPEN_TRAINING,
        TRAINEE,
        LEAD_NOW,
        NOW.shiftTimesId,
        LEAD_TYPE,
        LEAD_LATER,
        LATER.shiftTimesId,
        LEAD_TYPE,
        TRAINED_NOW,
        NOW.shiftTimesId,
        TRAINED_TYPE,
        TRAINED_LATER,
        LATER.shiftTimesId,
        TRAINED_TYPE,
      ]
    );
    await insertVolunteerShift(LEAD.shiftboardId, LEAD_NOW);
    await insertVolunteerShift(LEAD.shiftboardId, LEAD_LATER);
    await insertVolunteerShift(TRAINED.shiftboardId, PAST_TRAINING_SLOT);
  });

  test.afterAll(async () => {
    await cleanupAllTestData();
    await closePool();
  });

  test("every grant holder adds a walk-up to the running shift", async () => {
    const actors = [LEAD, MEMBER, VC, DEPT_VC, MANAGER, ADMIN_VOLUNTEER];
    for (const actor of actors) {
      const res = await post(
        actor.shiftboardId,
        NOW.shiftTimesId,
        TARGET.shiftboardId,
        NOW.timePositionId
      );
      expect(res.status(), actor.playaName).toBe(201);
      await deleteVolunteerShift(TARGET.shiftboardId, NOW.timePositionId);
    }
    // and anyone adds themselves
    const self = await post(
      MEMBER.shiftboardId,
      NOW.shiftTimesId,
      MEMBER.shiftboardId,
      NOW.timePositionId
    );
    expect(self.status()).toBe(201);
    await deleteVolunteerShift(MEMBER.shiftboardId, NOW.timePositionId);
  });

  test("outside the window only the roster's runners add others", async () => {
    for (const actor of [LEAD, VC, DEPT_VC, MANAGER, ADMIN_VOLUNTEER]) {
      const res = await post(
        actor.shiftboardId,
        LATER.shiftTimesId,
        TARGET.shiftboardId,
        LATER.timePositionId
      );
      expect(res.status(), actor.playaName).toBe(201);
      await deleteVolunteerShift(TARGET.shiftboardId, LATER.timePositionId);
    }
    const refused = await post(
      MEMBER.shiftboardId,
      LATER.shiftTimesId,
      TARGET.shiftboardId,
      LATER.timePositionId
    );
    expect(refused.status()).toBe(403);
    // and learns nothing about the other person's schedule
    const asked = await post(
      MEMBER.shiftboardId,
      LATER.shiftTimesId,
      TRAINED.shiftboardId,
      TRAINED_LATER,
      "/preflight"
    );
    expect(await asked.json()).toEqual({
      blockers: [
        {
          code: "admin-only",
          message: "You can't add other people to this shift.",
        },
      ],
      training: null,
      warnings: [],
    });
  });

  test("the server answers about training; the shift list stays private", async () => {
    const api = await as(LEAD.shiftboardId);
    const list = await api.get(`/api/volunteers/${TARGET.shiftboardId}/shifts`);
    expect(list.status()).toBe(403);
    const ask = (who: number) =>
      post(
        LEAD.shiftboardId,
        NOW.shiftTimesId,
        who,
        TRAINED_NOW,
        "/preflight"
      ).then((res) => res.json());
    expect((await ask(TRAINED.shiftboardId)).training).toMatchObject({
      positionName: "E2E Trainee",
      type: "E2E Training",
    });
    const untrained = await ask(TARGET.shiftboardId);
    expect(untrained.training).toBeNull();
    expect(untrained.warnings.join()).toContain("requires training");
  });

  test("a lead adds a trained walk-up from the dialog", async ({ page }) => {
    await signInAs(page, LEAD);
    const dialog = await openDialog(page, NOW.shiftTimesId, TRAINED.playaName);
    await expect(
      dialog.getByText("this volunteer has already signed up")
    ).toBeVisible();
    await dialog.getByRole("button", { name: "Add volunteer" }).click();
    await expect(dialog).toBeHidden();
    await expect(
      page.getByRole("row").filter({ hasText: TRAINED.worldName })
    ).toBeVisible();
  });

  test("a signed-in volunteer adds an untrained walk-up during the shift", async ({
    page,
  }) => {
    await signInAs(page, MEMBER);
    const dialog = await openDialog(page, NOW.shiftTimesId, TARGET.playaName);
    // no training is left to pick, so none is demanded
    await expect(
      dialog.getByText("there are no available trainings")
    ).toBeVisible();
    await expect(
      dialog.getByRole("combobox", { name: /Training time/ })
    ).toHaveCount(0);
    await dialog.getByRole("button", { name: "Add volunteer" }).click();
    await expect(dialog).toBeHidden();
    await expect(
      page.getByRole("row").filter({ hasText: TARGET.worldName })
    ).toBeVisible();
    await deleteVolunteerShift(TARGET.shiftboardId, TRAINED_NOW);
  });

  test("a lead picking a training they don't run still adds the walk-up", async ({
    page,
  }) => {
    await signInAs(page, LEAD);
    const dialog = await openDialog(page, LATER.shiftTimesId, TARGET.playaName);
    await dialog.getByRole("combobox", { name: /Training time/ }).click();
    await page
      .getByRole("option", { disabled: false, name: /E2E Training/ })
      .click();
    await dialog.getByRole("combobox", { name: /Training position/ }).click();
    await page.getByRole("option", { name: /E2E Trainee/ }).click();
    await dialog.getByRole("button", { name: "Add volunteer" }).click();
    await expect(
      page.getByText("Added to the shift, but not to the training")
    ).toBeVisible();
    await expect(dialog).toBeHidden();
  });

  test("outside the window the page offers no way to add others", async ({
    page,
  }) => {
    await signInAs(page, MEMBER);
    await page.goto(`/shifts/${LATER.shiftTimesId}/volunteers`);
    await expect(
      page.getByRole("button", { name: "Add this shift" })
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Add volunteer" })
    ).toHaveCount(0);
  });
});
