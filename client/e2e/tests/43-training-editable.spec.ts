import { expect, test } from "@playwright/test";

import { closePool, getPool } from "../helpers/db";
import { clearCourses, loadCourse } from "../helpers/sampleCourse";
import { buildSessionCookieHeader } from "../helpers/session";

// #795 4e: a training section shows the course text until an edited version
// is published, then the published HTML.
const ADMIN = 1; // builtin SuperAdmin
const SLUG = "training.basics.overview";
const COURSE_TEXT = "Everything in this sample course is made up.";
const clear = () =>
  getPool().execute("DELETE FROM op_content WHERE slug LIKE 'training.%'");

test.describe("editable training (#795 4e)", () => {
  test.beforeAll(async () => {
    await clear();
    await loadCourse("basics");
  });
  test.afterAll(async () => {
    await clear();
    await clearCourses();
    await closePool();
  });

  test("course text until published, then the edit", async ({
    page,
    request,
  }) => {
    await page.goto("/training/basics");
    await expect(page.getByText(COURSE_TEXT)).toBeVisible();

    const headers = { cookie: buildSessionCookieHeader(ADMIN) };
    const draft = await (
      await request.put(`/api/content/${SLUG}`, {
        data: JSON.stringify({ baseId: null, html: "<p>E2E new overview</p>" }),
        headers,
      })
    ).json();
    await page.reload();
    await expect(page.getByText(COURSE_TEXT)).toBeVisible(); // draft isn't live

    const res = await request.post(`/api/content/${SLUG}`, {
      data: JSON.stringify({ publish: draft.id }),
      headers,
    });
    expect(res.status()).toBe(200);
    await page.reload();
    await expect(page.getByText("E2E new overview")).toBeVisible();
    await expect(page.getByText(COURSE_TEXT)).toHaveCount(0);
  });
});
