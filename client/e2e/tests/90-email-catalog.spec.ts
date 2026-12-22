import { expect, request, test } from "@playwright/test";

import {
  assignRole,
  cleanupAllTestData,
  closePool,
  getPool,
  insertVolunteer,
} from "../helpers/db";
import {
  ADMIN_VOLUNTEER,
  SHIFT_VOLUNTEER,
  signInAsBuiltinAdmin,
} from "../fixtures/test-data";
import { buildSessionCookieHeader } from "../helpers/session";

// #757/#761: the email catalog. It reads; it never queues anything.
const YEAR = 2091;
const UNSUBSCRIBED_ROLE = 2000020;
const UNKNOWN = "e2e-not-in-catalog";
const as = (shiftboardId: number) =>
  request.newContext({
    baseURL: "http://localhost:3000",
    extraHTTPHeaders: { Cookie: buildSessionCookieHeader(shiftboardId) },
  });
const clean = async () => {
  await getPool().query("DELETE FROM op_content_calendar WHERE year = ?", [
    YEAR,
  ]);
  await getPool().query(
    "DELETE FROM op_email_queue WHERE `to` = 'e2e-catalog@test.local'"
  );
};
const queueSize = async () => {
  const [rows] = await getPool().query(
    "SELECT COUNT(*) AS n FROM op_email_queue"
  );
  return Number((rows as { n: number }[])[0].n);
};

interface IKind {
  category: string;
  stats: { sent: number; waiting: number };
  text: { body: string }[];
}
const catalog = async () => {
  const admin = await as(1);
  const res = await admin.get("/api/emails/catalog");
  expect(res.status()).toBe(200);
  const data = await res.json();
  const kind = (category: string) =>
    (data.kinds as IKind[]).find((k) => k.category === category)!;
  // the dry run
  const { due } = await (await admin.get("/api/emails/due")).json();
  const waiting = (category: string): number =>
    due.find((d: { category: string }) => d.category === category).n;
  return { data, kind, waiting };
};

test.describe("Email catalog (#757)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await insertVolunteer(SHIFT_VOLUNTEER);
    await insertVolunteer(ADMIN_VOLUNTEER);
    await assignRole(ADMIN_VOLUNTEER.shiftboardId, UNSUBSCRIBED_ROLE);
    await clean();
  });
  test.afterAll(async () => {
    await clean();
    await cleanupAllTestData();
    await closePool();
  });

  test("counts what was sent and what is due, and queues nothing", async () => {
    const before = await catalog();

    // two entries due in 7 days; one owner has unsubscribed
    for (const owner of [SHIFT_VOLUNTEER, ADMIN_VOLUNTEER])
      await getPool().query(
        `INSERT INTO op_content_calendar (changed_by, year, title, owner_id, update_by, status)
         VALUES (1, ?, 'E2E catalog entry', ?,
           DATE_ADD(DATE(CONVERT_TZ(NOW(), 'UTC', 'America/Los_Angeles')), INTERVAL 7 DAY),
           'draft')`,
        [YEAR, owner.shiftboardId]
      );
    for (const [category, state] of [
      ["assignment", "sent"],
      ["assignment", "sent"],
      [UNKNOWN, "queued"],
    ])
      await getPool().query(
        `INSERT INTO op_email_queue
          (\`to\`, reply_to, \`from\`, subject, body_text, category, state, sent_at, next_attempt_at)
         VALUES ('e2e-catalog@test.local', 'x@test.local', 'x@test.local', 's', 'b', ?, ?,
           IF(? = 'sent', NOW(), NULL), DATE_ADD(NOW(), INTERVAL 1 DAY))`,
        [category, state, state]
      );
    const size = await queueSize();

    const after = await catalog();
    expect(after.waiting("calendar-*")).toBe(before.waiting("calendar-*") + 1);
    expect(after.kind("assignment").stats.sent).toBe(
      before.kind("assignment").stats.sent + 2
    );
    expect(
      after.data.unlisted.categories.map(
        (c: { category: string }) => c.category
      )
    ).toContain(UNKNOWN);
    // the text shows what gets filled in
    expect(after.kind("assignment").text[0].body).toContain("{{shift}}");
    expect(await queueSize()).toBe(size);

    const volunteer = await as(SHIFT_VOLUNTEER.shiftboardId);
    expect((await volunteer.get("/api/emails/catalog")).status()).toBe(403);
    expect((await volunteer.get("/api/emails/due")).status()).toBe(403);
  });

  test("an admin opens it from the Emails page", async ({ page }) => {
    await signInAsBuiltinAdmin(page);
    await page.goto("/emails");
    await page.getByRole("link", { name: /Email catalog/ }).click();
    const kind = page.getByRole("region", { name: "Shift assigned" });
    await expect(kind).toContainText("Sent by: The app");
    await kind.getByText("What it says: You signed yourself up").click();
    await expect(kind).toContainText("{{position}}");
  });
});
