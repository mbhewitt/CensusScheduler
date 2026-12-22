import crypto from "crypto";

import { expect, request, test } from "@playwright/test";
import type { RowDataPacket } from "mysql2";

import {
  FUTURE_SHIFT,
  makeTestVolunteer,
  ROLE_BEHAVIORAL_STANDARDS_ID,
  signInAsBuiltinAdmin,
} from "../fixtures/test-data";
import {
  assignRole,
  cleanupAllTestData,
  closePool,
  getPool,
  insertFullShift,
  insertVolunteer,
} from "../helpers/db";
import { buildSessionCookieHeader } from "../helpers/session";

// UX-23: the unsubscribe link in an email works without sign-in. No mail is
// sent: the rows are read off the queue (example.invalid never delivers).
const EMAIL_UNSUBSCRIBED = 2000020;
const BASE = "http://localhost:3000";
const volunteer = makeTestVolunteer({
  shiftboardId: 9_008_101,
  email: "e2e-unsub@example.invalid",
});
const bystander = makeTestVolunteer({
  shiftboardId: 9_008_102,
  email: "e2e-unsub-other@example.invalid",
});

const isOut = async (id: number) => {
  const [rows] = await getPool().query<RowDataPacket[]>(
    `SELECT 1 FROM op_volunteer_roles
     WHERE shiftboard_id = ? AND role_id = ? AND add_role AND NOT remove_role`,
    [id, EMAIL_UNSUBSCRIBED]
  );
  return rows.length > 0;
};

const queuedBody = async () => {
  const [rows] = await getPool().query<RowDataPacket[]>(
    "SELECT body_text, body_html FROM op_email_queue WHERE `to` = ? ORDER BY id DESC LIMIT 1",
    [volunteer.email]
  );
  return rows[0];
};

const clearQueue = () =>
  getPool().query("DELETE FROM op_email_queue WHERE `to` IN (?, ?)", [
    volunteer.email,
    bystander.email,
  ]);

test.describe("Signed unsubscribe link (UX-23)", () => {
  let token = "";

  test.beforeAll(async () => {
    await cleanupAllTestData();
    await clearQueue();
    await insertVolunteer(volunteer);
    await insertVolunteer(bystander);
    await assignRole(volunteer.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
    await insertFullShift(FUTURE_SHIFT);
  });

  test.afterAll(async () => {
    await clearQueue();
    await cleanupAllTestData();
    await closePool();
  });

  test("a shift email carries the person's own link", async ({ page }) => {
    await signInAsBuiltinAdmin(page);
    const added = await page.request.post(
      `/api/shifts/${FUTURE_SHIFT.shiftTimesId}/volunteers`,
      {
        data: JSON.stringify({
          shiftboardId: volunteer.shiftboardId,
          timePositionId: FUTURE_SHIFT.timePositionId,
        }),
      }
    );
    expect(added.status()).toBe(201);
    await expect.poll(queuedBody).toBeTruthy();
    const body = await queuedBody();
    const match = /\/unsubscribe\?t=([\w.-]+)/.exec(body.body_text);
    expect(match).not.toBeNull();
    token = match![1];
    expect(token.startsWith(`${volunteer.shiftboardId}.`)).toBe(true);
    if (body.body_html) expect(body.body_html).toContain(`?t=${token}`);
  });

  test("forged and altered tokens do nothing", async () => {
    const api = await request.newContext({ baseURL: BASE });
    const [id, mac] = token.split(".");
    const forged = crypto
      .createHmac("sha256", "not-the-secret:unsubscribe")
      .update(`${volunteer.shiftboardId}\n${volunteer.email}`)
      .digest("base64url");
    for (const bad of [
      `${id}.${forged}`,
      `${id}.${mac.slice(0, -2)}${mac.endsWith("AA") ? "BB" : "AA"}`,
      // another person's number on this signature
      `${bystander.shiftboardId}.${mac}`,
      "",
    ]) {
      const url = `/api/unsubscribe?t=${encodeURIComponent(bad)}`;
      expect((await api.post(url)).status(), bad).toBe(400);
      expect((await api.get(url)).status(), bad).toBe(400);
    }
    expect(await isOut(volunteer.shiftboardId)).toBe(false);
    expect(await isOut(bystander.shiftboardId)).toBe(false);

    // the token is not a sign-in
    const asCookie = await request.newContext({
      baseURL: BASE,
      extraHTTPHeaders: { Cookie: `census-session=${token}` },
    });
    expect(
      (
        await asCookie.get(
          `/api/volunteers/${volunteer.shiftboardId}/account`
        )
      ).status()
    ).toBe(401);
    // and a session is not a token
    const session = buildSessionCookieHeader(volunteer.shiftboardId).split(
      "="
    )[1];
    expect((await api.post(`/api/unsubscribe?t=${session}`)).status()).toBe(
      400
    );
  });

  test("signed out: opening the link only asks; the button unsubscribes", async ({
    page,
  }) => {
    await page.goto(`/unsubscribe?t=${token}`);
    await expect(page.getByText("e•••@example.invalid")).toBeVisible();
    expect(await isOut(volunteer.shiftboardId)).toBe(false);

    await page.getByRole("button", { name: "Unsubscribe" }).click();
    await expect(page.getByText(/is unsubscribed/)).toBeVisible();
    expect(await isOut(volunteer.shiftboardId)).toBe(true);
    expect(await isOut(bystander.shiftboardId)).toBe(false);
    expect(await page.context().cookies()).not.toContainEqual(
      expect.objectContaining({ name: "census-session" })
    );
  });

  test("a reused link can only unsubscribe, and dies with the address", async () => {
    const api = await request.newContext({ baseURL: BASE });
    const url = `/api/unsubscribe?t=${token}`;
    const again = await api.post(url, { data: { unsubscribed: false } });
    expect(again.status()).toBe(200);
    expect(await isOut(volunteer.shiftboardId)).toBe(true);
    expect((await api.delete(url)).status()).toBe(404);
    expect(await isOut(volunteer.shiftboardId)).toBe(true);

    await getPool().query(
      "UPDATE op_volunteers SET email = ? WHERE shiftboard_id = ?",
      ["e2e-unsub-new@example.invalid", volunteer.shiftboardId]
    );
    expect((await api.post(url)).status()).toBe(400);
  });

  test("a broken link offers sign-in", async ({ page }) => {
    await page.goto("/unsubscribe?t=1.nonsense");
    await expect(page.getByText(/link is not valid/)).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Sign in to unsubscribe" })
    ).toBeVisible();
  });
});
