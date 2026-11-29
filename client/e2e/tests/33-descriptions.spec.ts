import { expect, test } from "@playwright/test";

import { htmlToText, textToHtml } from "../../src/utils/richText";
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

// #795 a2: rich-text shift type / position descriptions, with
// History from the system-versioned rows (#620).
const volunteer = makeTestVolunteer({
  shiftboardId: 9_000_610,
  playaName: "E2E DescReader",
  worldName: "Desc Reader",
  email: "e2e-desc@test.local",
  passcode: "6161",
});
const NAME = "E2E Desc Position";
const POSITION_ID = 3; // "Sampler"
const as = (id: number) => ({ cookie: buildSessionCookieHeader(id) });
const admin = () => as(ADMIN_VOLUNTEER.shiftboardId);
const positionRow = async () => {
  const [rows] = await getPool().query(
    "SELECT position_type_id AS id, position_details AS description FROM op_position_type WHERE position = ?",
    [NAME]
  );
  return (rows as { description: string; id: number }[])[0];
};
const dropPosition = () =>
  getPool().execute("DELETE FROM op_position_type WHERE position = ?", [NAME]);

test.describe("descriptions (#795 a2)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await dropPosition();
    await insertVolunteer(volunteer);
    await insertVolunteer(ADMIN_VOLUNTEER);
    await assignRole(ADMIN_VOLUNTEER.shiftboardId, ROLE_SUPER_ADMIN_ID);
    await assignRole(
      ADMIN_VOLUNTEER.shiftboardId,
      ROLE_BEHAVIORAL_STANDARDS_ID
    );
  });

  test.afterAll(async () => {
    await dropPosition();
    await cleanupAllTestData();
    await closePool();
  });

  test("legacy plain text converts both ways", () => {
    const html = textToHtml("Bring water\n- a **hat**\n---\nThanks & bye");
    expect(html).toBe(
      "<p>Bring water</p><ul><li><p>a <strong>hat</strong></p></li></ul><hr><p>Thanks &amp; bye</p>"
    );
    expect(textToHtml(html)).toBe(html); // already HTML: untouched
    expect(htmlToText(html)).toBe("Bring water\n- a hat\n\nThanks & bye");
  });

  test("API: saved as clean HTML, history with who + when", async ({
    request,
  }) => {
    const write = (
      method: "PATCH" | "POST",
      id: number | null,
      details: string
    ) =>
      request.fetch(`/api/shifts/positions${id ? `/${id}` : ""}`, {
        data: JSON.stringify({
          critical: false,
          details,
          endTimeOffset: 0,
          lead: false,
          name: NAME,
          prerequisite: { id: null },
          role: { id: null },
          startTimeOffset: 0,
        }),
        headers: admin(),
        method,
      });

    expect((await write("POST", null, "Line one\n- a **b**")).status()).toBe(
      201
    );
    const { id, description: first } = await positionRow();
    expect(first).toBe(
      "<p>Line one</p><ul><li><p>a <strong>b</strong></p></li></ul>"
    );

    await write("PATCH", id, '<p onclick="x()">v2<script>bad()</script></p>');
    expect((await positionRow()).description).toBe("<p>v2</p>");
    // a save that doesn't touch the description adds no description version
    await write("PATCH", id, "<p>v2</p>");
    await write("PATCH", id, "<p></p>"); // emptied editor
    expect((await positionRow()).description).toBe("");

    const denied = await request.get(`/api/history/position/${id}`, {
      headers: as(volunteer.shiftboardId),
    });
    expect(denied.status()).toBe(403);
    expect(
      (await request.get("/api/history/nope/1", { headers: admin() })).status()
    ).toBe(400);

    const res = await request.get(`/api/history/position/${id}`, {
      headers: admin(),
    });
    expect(res.status()).toBe(200);
    const versions = (await res.json()) as {
      changedBy: string;
      html: string;
      savedAt: string;
    }[];
    expect(versions.map((v) => v.html)).toEqual(["", "<p>v2</p>", first]);
    expect(versions[0].changedBy).toBe(ADMIN_VOLUNTEER.playaName);
    expect(versions[0].savedAt).toMatch(/^\d{4}-\d\d-\d\d \d\d:\d\d/);
  });

  test("UI: edit a position's details, then see it in History", async ({
    page,
  }) => {
    await signInAs(page, ADMIN_VOLUNTEER);
    await page.goto(`/shifts/positions/update/${POSITION_ID}`);
    const editor = page.locator('[contenteditable="true"]');
    await expect(editor).toBeVisible();
    await editor.click();
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.type("E2E rich details");
    await page.getByRole("button", { name: "Update shift position" }).click();
    await page.waitForURL(/\/shifts\/positions$/);
    await publishDrafts(page);

    await page.goto(`/shifts/positions/update/${POSITION_ID}`);
    await expect(page.locator('[contenteditable="true"]')).toContainText(
      "E2E rich details"
    );
    await page.getByRole("button", { name: "History" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText(ADMIN_VOLUNTEER.playaName)).toBeVisible();
    await expect(dialog).toContainText("E2E rich details");
  });
});
