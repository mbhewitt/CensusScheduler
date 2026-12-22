import { expect, test } from "@playwright/test";

import { signInAsBuiltinAdmin } from "../fixtures/test-data";
import { closePool, getPool } from "../helpers/db";
import { buildSessionCookieHeader } from "../helpers/session";

// #399: every field on the shift setup forms says what it does, and the text
// is editable copy.
const ADMIN = 1; // builtin SuperAdmin
const SLUG = "field.position-critical";
const clear = () =>
  getPool().execute("DELETE FROM op_content WHERE slug LIKE 'field.%'");

test.describe("setup form help (#399)", () => {
  test.beforeAll(clear);
  test.afterAll(async () => {
    await clear();
    await closePool();
  });

  test("position and shift type forms explain their fields", async ({
    page,
    request,
  }) => {
    await signInAsBuiltinAdmin(page);
    await page.goto("/shifts/positions/create");
    await expect(
      page.getByText("A position that must not go empty.")
    ).toBeVisible();
    await expect(
      page.getByText("Only people with this role can sign up.")
    ).toBeVisible();

    await page.goto("/shifts/types/update/3");
    await expect(
      page.getByText("For shifts away from the event, such as meetings.")
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Add time" })).toBeHidden();
    await page.getByRole("tab", { name: "Days and times" }).click();
    await page.getByRole("button", { name: "Add time" }).click();
    await expect(
      page.getByRole("dialog").getByText("A short label that tells this time")
    ).toBeVisible();

    // a published edit replaces the built-in line
    const headers = { cookie: buildSessionCookieHeader(ADMIN) };
    const draft = await (
      await request.put(`/api/content/${SLUG}`, {
        data: JSON.stringify({
          baseId: null,
          html: "<p>Never leave empty.</p>",
        }),
        headers,
      })
    ).json();
    const res = await request.post(`/api/content/${SLUG}`, {
      data: JSON.stringify({ publish: draft.id }),
      headers,
    });
    expect(res.status()).toBe(200);
    await page.goto("/shifts/positions/create");
    await expect(page.getByText("Never leave empty.")).toBeVisible();
  });
});
