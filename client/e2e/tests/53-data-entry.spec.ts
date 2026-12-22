import { expect, test } from "@playwright/test";
import type { RowDataPacket } from "mysql2";

import {
  ADMIN_VOLUNTEER,
  makeTestVolunteer,
  ROLE_BEHAVIORAL_STANDARDS_ID,
  ROLE_SUPER_ADMIN_ID,
  SHIFT_VOLUNTEER,
  signInAs,
} from "../fixtures/test-data";
import {
  assignRole,
  cleanupAllTestData,
  closePool,
  getPool,
  insertVolunteer,
} from "../helpers/db";
import { buildDeviceCookieValue, DEVICE_COOKIE_NAME } from "../helpers/device";
import { buildSessionCookieHeader } from "../helpers/session";

// #734: survey keying on lab laptops, sealed answers, view/export by role.
const ROLE_DATA_ENTRY_ID = 25312;
const ROLE_STATISTICIAN_ID = 2000060;
const statistician = makeTestVolunteer({
  shiftboardId: 9_000_734,
  playaName: "E2E Statistician",
  worldName: "Stat Tester",
  email: "e2e-statistician@test.local",
  passcode: "7340",
});
const laptop = buildDeviceCookieValue("e2e-laptop", undefined, "data-entry");
const tablet = buildDeviceCookieValue("e2e-tablet");
const as = (id: number, device?: string) => ({
  cookie: [
    buildSessionCookieHeader(id),
    ...(device ? [`${DEVICE_COOKIE_NAME}=${device}`] : []),
  ].join("; "),
});
const answers = {
  clicker: "123",
  pnum: "1",
  pden: "5",
  q1: "34",
  q2: "2",
  q3: "3",
  q4: "1",
  q5: "3",
  q5_text: "nonbinary",
  q6: "1,5",
  q7: "4",
  q8: ".",
  q9: "1",
  q10: "1",
};
const year = 2026;
const keyer = SHIFT_VOLUNTEER.shiftboardId;

test.describe.serial("Lab data entry (#734)", () => {
  let envelopeId = 0;
  let formId = 0;

  test.beforeAll(async () => {
    await cleanupAllTestData();
    const db = getPool();
    await db.execute("DELETE FROM op_entry_form");
    await db.execute("DELETE FROM op_entry_envelope");
    for (const v of [SHIFT_VOLUNTEER, ADMIN_VOLUNTEER, statistician])
      await insertVolunteer(v);
    await assignRole(keyer, ROLE_DATA_ENTRY_ID);
    // a data-entry laptop is a provisioned device, so on-playa rules apply
    await assignRole(keyer, ROLE_BEHAVIORAL_STANDARDS_ID);
    await assignRole(ADMIN_VOLUNTEER.shiftboardId, ROLE_SUPER_ADMIN_ID);
    await assignRole(ADMIN_VOLUNTEER.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
    await assignRole(statistician.shiftboardId, ROLE_STATISTICIAN_ID);
    await assignRole(statistician.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
  });
  test.afterAll(async () => {
    const db = getPool();
    await db.execute("DELETE FROM op_entry_form");
    await db.execute("DELETE FROM op_entry_envelope");
    await cleanupAllTestData();
    await closePool();
  });

  test("keying works only on a data-entry laptop", async ({ request }) => {
    const start = (device?: string) =>
      request.post("/api/data-entry", {
        data: JSON.stringify({
          year,
          site: "Gate",
          shiftDate: "2026-08-31",
          lane: "2",
        }),
        headers: as(keyer, device),
      });
    expect((await start()).status()).toBe(403);
    expect((await start(tablet)).status()).toBe(403);
    const res = await start(laptop);
    expect(res.status()).toBe(201);
    envelopeId = (await res.json()).envelopeId;
  });

  test("forms are checked, then sealed in the database", async ({
    request,
  }) => {
    const save = (a: object, seq = 1) =>
      request.post("/api/data-entry/forms", {
        data: JSON.stringify({ answers: a, envelopeId, keyedMs: 20000, seq }),
        headers: as(keyer, laptop),
      });
    expect((await save({ ...answers, q2: "99" })).status()).toBe(400);
    expect((await save({ ...answers, q4_text: "x" })).status()).toBe(400);
    const ok = await save(answers);
    expect(ok.status()).toBe(201);
    formId = (await ok.json()).formId;
    expect((await save(answers)).status()).toBe(409);

    const [[row]] = await getPool().query<RowDataPacket[]>(
      "SELECT answers FROM op_entry_form WHERE form_id = ?",
      [formId]
    );
    const raw = (row.answers as Buffer).toString("latin1");
    expect(raw).not.toContain("nonbinary");
    expect(raw).not.toContain('"q1"');

    const mine = await (
      await request.get(`/api/data-entry?view=mine&year=${year}`, {
        headers: as(keyer, laptop),
      })
    ).json();
    expect(mine.forms).toHaveLength(1);
    expect(mine.forms[0].answers).toEqual(answers);
  });

  test("the statistician views and downloads; only the keyer fixes", async ({
    request,
  }) => {
    const stat = as(statistician.shiftboardId);
    const csv = await request.get(
      `/api/data-entry/export?year=${year}&format=wide`,
      { headers: stat }
    );
    expect(csv.status()).toBe(200);
    const text = await csv.text();
    expect(text).toContain("q1,34");
    expect(text).toContain("q5_text,nonbinary");
    expect(
      (
        await request.get(`/api/data-entry/export?year=${year}`, {
          headers: as(keyer, laptop),
        })
      ).status()
    ).toBe(403);

    const fix = (headers: { cookie: string }) =>
      request.patch(`/api/data-entry/forms/${formId}`, {
        data: JSON.stringify({ answers: { ...answers, q1: "35" } }),
        headers,
      });
    expect((await fix(stat)).status()).toBe(403);
    expect((await fix(as(keyer))).status()).toBe(403); // not on the laptop
    expect((await fix(as(keyer, laptop))).status()).toBe(200);
    const [[versions]] = await getPool().query<RowDataPacket[]>(
      "SELECT COUNT(*) AS n FROM op_entry_form FOR SYSTEM_TIME ALL WHERE form_id = ?",
      [formId]
    );
    expect(Number(versions.n)).toBe(2); // the old answers are kept
  });

  test("a blind re-key measures the error rate", async ({ request }) => {
    const admin = as(ADMIN_VOLUNTEER.shiftboardId, laptop);
    const res = await request.post("/api/data-entry", {
      data: JSON.stringify({ rekey: true, year }),
      headers: admin,
    });
    expect(res.status()).toBe(201);
    const rekey = await res.json();
    expect(rekey.rekeyOf).toBe(envelopeId);
    expect(rekey).not.toHaveProperty("answers");
    expect(
      (
        await request.post("/api/data-entry/forms", {
          data: JSON.stringify({
            answers: { ...answers, q1: "36" },
            envelopeId: rekey.envelopeId,
            seq: 1,
          }),
          headers: admin,
        })
      ).status()
    ).toBe(201);
    const all = await (
      await request.get(`/api/data-entry?view=all&year=${year}`, {
        headers: as(statistician.shiftboardId),
      })
    ).json();
    expect(all.summary.rekey).toEqual({ compared: 13, differing: 1 });
  });

  test("a keyer keys a form without the mouse", async ({ page, context }) => {
    await signInAs(page, SHIFT_VOLUNTEER);
    await context.addCookies([
      { name: DEVICE_COOKIE_NAME, url: "http://localhost:3000", value: laptop },
    ]);
    await page.goto("/data-entry");
    await page.getByLabel("Site").click();
    await page.getByRole("option", { name: "BxB" }).click();
    await page.getByRole("button", { name: "Start envelope" }).click();
    await expect(page.getByText(/BxB · .* · form 1/)).toBeVisible();
    await page.getByLabel("Keying form").focus();
    // clicker 123 · person 1 · of 5 · age 41 · CA · 3rd · never · woman ·
    // Asian · 50-100k · bachelor · yes · standard · save
    const keys = [..."123", "1", "Enter", "5", "Enter", ..."41", ..."23112"];
    keys.push("Enter", ..."4611", "Enter");
    for (const k of keys) await page.keyboard.press(k);
    await expect(page.getByText("1 keyed")).toBeVisible();
    await expect(page.getByText(/form 2/)).toBeVisible();
    const [[n]] = await getPool().query<RowDataPacket[]>(
      "SELECT COUNT(*) AS n FROM op_entry_form AS f JOIN op_entry_envelope AS e USING (envelope_id) WHERE e.site = 'BxB'"
    );
    expect(Number(n.n)).toBe(1);
  });
});
