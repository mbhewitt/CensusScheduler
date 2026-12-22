import { expect, request, test } from "@playwright/test";

import {
  assignRole,
  cleanupAllTestData,
  closePool,
  getPool,
  insertFullShift,
  insertRole,
  insertVolunteer,
  insertVolunteerShift,
  type TestShiftSetup,
} from "../helpers/db";
import {
  ADMIN_VOLUNTEER,
  SHIFT_VOLUNTEER,
  signInAsBuiltinAdmin,
} from "../fixtures/test-data";
import { buildSessionCookieHeader } from "../helpers/session";

// #753: the reminders nothing used to send, and the coverage view. The test
// server never hands mail to a mail server: everything here is queue rows.
// The shift and training reminders are switched on there; the sign-in one is
// left off (playwright.config).
const DATE_ID = 9000900;
const ROLE_ID = 9000901;
const UNSUBSCRIBED_ROLE = 2000020;
const SHIFT: TestShiftSetup = {
  categoryId: 9000902,
  categoryName: "E2E Reminder Category",
  department: "E2E Testing",
  shiftNameId: 9000903,
  shiftName: "E2E Reminder Shift",
  shiftTimesId: 9000904,
  startTime: "2091-01-01 10:00",
  endTime: "2091-01-01 14:00",
  positionTypeId: 9000905,
  positionName: "E2E Reminder Position",
  timePositionId: 9000906,
  slots: 5,
};
const SECRET = process.env.CRON_SECRET ?? "e2e-cron-secret-not-for-prod";

const clean = async () => {
  const db = getPool();
  await db.query(
    "DELETE FROM op_email_queue WHERE `to` LIKE 'e2e-%@test.local'"
  );
  await db.query(
    "DELETE FROM op_position_trainings WHERE position_type_id = ?",
    [SHIFT.positionTypeId]
  );
  await db.query(
    "DELETE FROM op_trainings WHERE training_name = 'E2E Reminder Training'"
  );
  await cleanupAllTestData();
  await db.query("DELETE FROM op_dates WHERE date_id = ?", [DATE_ID]);
};
const context = (headers: Record<string, string>) =>
  request.newContext({
    baseURL: "http://localhost:3000",
    extraHTTPHeaders: headers,
  });
const as = (shiftboardId: number) =>
  context({ Cookie: buildSessionCookieHeader(shiftboardId) });
const runJob = async (query = "") => {
  const cron = await context({ Authorization: `Bearer ${SECRET}` });
  const res = await cron.post(`/api/cron/email-reminders${query}`);
  expect(res.status()).toBe(200);
  const { results } = await res.json();
  return (category: string) =>
    (results as { category: string; due: number; off: boolean }[]).find(
      (r) => r.category === category
    )!;
};
const queued = async (to: string) => {
  const [rows] = await getPool().query(
    "SELECT category, subject, body_text FROM op_email_queue WHERE `to` = ? ORDER BY category",
    [to]
  );
  return rows as { body_text: string; category: string; subject: string }[];
};

test.describe("Email reminders and coverage (#753)", () => {
  test.beforeAll(async () => {
    await clean();
    const db = getPool();
    await insertVolunteer(SHIFT_VOLUNTEER);
    await insertVolunteer(ADMIN_VOLUNTEER);
    await assignRole(ADMIN_VOLUNTEER.shiftboardId, UNSUBSCRIBED_ROLE);
    // a shift tomorrow (Pacific) that needs a training neither of them has
    await db.query(
      `INSERT INTO op_dates (date_id, date, datename) VALUES (?,
         DATE_ADD(DATE(CONVERT_TZ(NOW(), 'UTC', 'America/Los_Angeles')), INTERVAL 1 DAY),
         'E2E tomorrow')`,
      [DATE_ID]
    );
    await insertFullShift(SHIFT);
    await db.query(
      "UPDATE op_shift_times SET start_date_id = ? WHERE shift_times_id = ?",
      [DATE_ID, SHIFT.shiftTimesId]
    );
    await insertRole(ROLE_ID, "E2E Reminder Role");
    await db.query(
      `INSERT INTO op_trainings (training_name, role_id, code, url, create_training)
       VALUES ('E2E Reminder Training', ?, 'e2e-reminder', '', 1)`,
      [ROLE_ID]
    );
    await db.query(
      `INSERT INTO op_position_trainings (position_type_id, training_id)
       SELECT ?, training_id FROM op_trainings WHERE training_name = 'E2E Reminder Training'`,
      [SHIFT.positionTypeId]
    );
    await insertVolunteerShift(
      SHIFT_VOLUNTEER.shiftboardId,
      SHIFT.timePositionId
    );
    await insertVolunteerShift(
      ADMIN_VOLUNTEER.shiftboardId,
      SHIFT.timePositionId
    );
  });
  test.afterAll(async () => {
    await clean();
    await closePool();
  });

  test("the daily job queues each reminder once, only when switched on", async () => {
    const nobody = await context({});
    expect((await nobody.post("/api/cron/email-reminders")).status()).toBe(401);

    const dry = await runJob("?dryRun=1");
    expect(dry("shift-reminder-*").due).toBeGreaterThan(0);
    expect(dry("training-reminder-*").due).toBeGreaterThan(0);
    expect(dry("okta-sign-in-*")).toMatchObject({ off: true });
    expect(dry("okta-sign-in-*").due).toBeGreaterThan(0);
    expect(await queued(SHIFT_VOLUNTEER.email)).toEqual([]);

    const run = await runJob();
    expect(run("okta-sign-in-*").due).toBe(0);
    const mail = await queued(SHIFT_VOLUNTEER.email);
    expect(mail.map((m) => m.category.replace(/-\d.*/, ""))).toEqual([
      "shift-reminder",
      "training-reminder",
    ]);
    expect(mail[0].subject).toContain("your shift tomorrow");
    expect(mail[0].body_text).toContain(
      "E2E Reminder Shift: E2E Reminder Position, 10:00 to 14:00"
    );
    expect(mail[1].body_text).toContain("E2E Reminder Training");
    // unsubscribed: nothing
    expect(await queued(ADMIN_VOLUNTEER.email)).toEqual([]);

    await runJob();
    expect(await queued(SHIFT_VOLUNTEER.email)).toHaveLength(2);
  });

  test("coverage shows who no email reaches", async ({ page }) => {
    const volunteer = await as(SHIFT_VOLUNTEER.shiftboardId);
    expect((await volunteer.get("/api/emails/coverage")).status()).toBe(403);

    const admin = await as(1);
    const { states } = await (await admin.get("/api/emails/coverage")).json();
    const state = (label: string) =>
      states.find((s: { label: string }) => s.label === label);
    expect(state("Shift tomorrow").got).toBeGreaterThan(0);
    expect(state("After the event").emails).toEqual([]);

    await signInAsBuiltinAdmin(page);
    await page.goto("/emails/catalog");
    await page.getByRole("link", { name: "Coverage" }).click();
    const unreached = page.getByText("No email reaches these people.");
    await expect(
      page.getByRole("region", { name: "After the event" }).filter({
        has: unreached,
      })
    ).toBeVisible();
    await expect(
      page.getByRole("region", { name: "Shift tomorrow" }).filter({
        has: unreached,
      })
    ).toHaveCount(0);
  });
});
