import { expect, test } from "@playwright/test";
import type { RowDataPacket } from "mysql2";

import {
  ADMIN_VOLUNTEER,
  FUTURE_SHIFT,
  signInAsBuiltinAdmin,
} from "../fixtures/test-data";
import {
  cleanupAllTestData,
  closePool,
  getPool,
  insertFullShift,
  insertVolunteer,
} from "../helpers/db";
import { buildSessionCookieHeader } from "../helpers/session";

// #907 (Mew 2026-11-29): setup edits save as drafts and only change things
// when a FormEditor publishes them. The suite sends the publish header on
// every request (playwright.config), so contexts made here without it are
// the "editor's browser".
const SUPER = 1; // builtin SuperAdmin, which counts as FormEditor
const category = `/api/shifts/categories/${FUTURE_SHIFT.categoryId}`;
const rename = (name: string) => ({
  department: { name: "Sampling" },
  name,
});
const categoryName = async () => {
  const [rows] = await getPool().query<RowDataPacket[]>(
    "SELECT shift_category FROM op_shift_category WHERE shift_category_id = ?",
    [FUTURE_SHIFT.categoryId]
  );
  return rows[0].shift_category;
};

test.describe("drafts (#907)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await getPool().query("DELETE FROM op_drafts");
    await insertFullShift(FUTURE_SHIFT);
    await insertVolunteer(ADMIN_VOLUNTEER);
  });
  test.afterAll(async () => {
    await getPool().query("DELETE FROM op_drafts");
    await cleanupAllTestData();
    await closePool();
  });

  test("setup writes need a publish; drafts are editors only", async ({
    baseURL,
    playwright,
  }) => {
    const as = (id: number) =>
      playwright.request.newContext({
        baseURL,
        extraHTTPHeaders: { cookie: buildSessionCookieHeader(id) },
      });
    const editor = await as(SUPER);
    const direct = await editor.patch(category, {
      data: JSON.stringify(rename("E2E Direct")),
    });
    expect(direct.status()).toBe(409);
    expect(await categoryName()).toBe(FUTURE_SHIFT.categoryName);

    // someone without FormEditor/ShiftEditor can't see or save drafts
    // (#940 R3 retired the old plain Admin role)
    const admin = await as(ADMIN_VOLUNTEER.shiftboardId);
    expect((await admin.get("/api/drafts")).status()).toBe(403);

    // not a setup route → refused as a draft
    const bad = await editor.post("/api/drafts", {
      data: JSON.stringify({
        after: {},
        label: "x",
        method: "POST",
        path: "/api/shifts/1/volunteers",
      }),
    });
    expect(bad.status()).toBe(400);

    // a newer draft of the same edit replaces the older one
    for (const name of ["E2E Draft 1", "E2E Draft 2"]) {
      const saved = await editor.post("/api/drafts", {
        data: JSON.stringify({
          after: rename(name),
          before: rename(FUTURE_SHIFT.categoryName),
          label: "E2E category rename",
          method: "PATCH",
          path: category,
        }),
      });
      expect(saved.status()).toBe(201);
    }
    const listed = await (
      await editor.get(`/api/drafts?prefix=${encodeURIComponent(category)}`)
    ).json();
    expect(listed).toHaveLength(1);
    expect(listed[0]).toMatchObject({
      after: rename("E2E Draft 2"),
      by: expect.any(String),
      method: "PATCH",
    });
    expect(await categoryName()).toBe(FUTURE_SHIFT.categoryName);
  });

  test("Drafts page shows the change; Publish makes it", async ({ page }) => {
    await signInAsBuiltinAdmin(page);
    await page.goto("/drafts");
    const card = page
      .locator(".MuiCard-root")
      .filter({ hasText: "E2E category rename" });
    await expect(card.locator("del")).toHaveText(FUTURE_SHIFT.categoryName);
    await expect(card.locator("ins")).toHaveText("E2E Draft 2");
    await card.getByRole("button", { name: "Publish" }).click();
    // the toast, not the page's intro, which also says "published"
    await expect(page.locator("#notistack-snackbar")).toHaveText(
      / published$/
    );
    await expect.poll(categoryName).toBe("E2E Draft 2");
    await expect(card).toHaveCount(0);
  });

  test("a published form's edits wait for a publish; its status doesn't", async ({
    baseURL,
    playwright,
  }) => {
    const editor = await playwright.request.newContext({
      baseURL,
      extraHTTPHeaders: { cookie: buildSessionCookieHeader(SUPER) },
    });
    const { formId } = await (
      await editor.post("/api/forms", {
        data: JSON.stringify({
          slug: "e2e-drafts",
          title: "E2E Drafts form",
          year: 2099,
        }),
      })
    ).json();
    try {
      const path = `/api/forms/${formId}`;
      // still a draft form: saves directly
      expect(
        (
          await editor.patch(path, { data: JSON.stringify({ title: "E2E A" }) })
        ).status()
      ).toBe(200);
      expect(
        (
          await editor.patch(path, {
            data: JSON.stringify({ status: "published" }),
          })
        ).status()
      ).toBe(200);
      // live now: content waits, status alone goes through
      expect(
        (
          await editor.patch(path, { data: JSON.stringify({ title: "E2E B" }) })
        ).status()
      ).toBe(409);
      expect(
        (
          await editor.patch(path, {
            data: JSON.stringify({ status: "draft" }),
          })
        ).status()
      ).toBe(200);
    } finally {
      await getPool().query("DELETE FROM op_forms WHERE form_id = ?", [formId]);
    }
  });
});
