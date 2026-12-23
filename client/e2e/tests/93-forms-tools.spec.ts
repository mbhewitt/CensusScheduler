import { expect, type Page, test } from "@playwright/test";

import {
  assignRole,
  cleanupAllTestData,
  closePool,
  getPool,
  insertRole,
  insertVolunteer,
} from "../helpers/db";
import { buildSessionCookieHeader } from "../helpers/session";
import {
  makeTestVolunteer,
  ROLE_ADMIN_ID,
  ROLE_BEHAVIORAL_STANDARDS_ID,
  signInAs,
} from "../fixtures/test-data";

// #1062 items 4 to 8: the forms list, the answers page, the menu and the
// content calendar offer what the signed-in person can actually do.
const ROLE_FORM_EDITOR_ID = 2000044;
const ROLE_CONTENT_EDITOR_ID = 2000047;
const RESULTS_ROLE_ID = 9_002_850;
const GRANTS_ROLE_ID = 9_002_851;
const SLUG = "e2e-tools";
const YEAR = 2089;
const person = (shiftboardId: number, playaName: string) =>
  makeTestVolunteer({ playaName, shiftboardId });
const formEditor = person(9_002_840, "E2E Tools Forms");
const contentEditor = person(9_002_841, "E2E Tools Words");
const reader = person(9_002_842, "E2E Tools Reader");
const plain = person(9_002_843, "E2E Tools Plain");
const admin = person(9_002_844, "E2E Tools Admin");
const keeper = person(9_002_845, "E2E Tools Grants");
const all = [formEditor, contentEditor, reader, plain, admin, keeper];
const as = (id: number) => ({ Cookie: buildSessionCookieHeader(id) });
let openId = 0;
let draftId = 0;

const cleanup = async () => {
  const db = getPool();
  await db.execute(
    "DELETE r FROM op_form_responses r JOIN op_forms f USING (form_id) WHERE f.slug = ?",
    [SLUG]
  );
  await db.execute("DELETE FROM op_forms WHERE slug = ?", [SLUG]);
  await db.execute("DELETE FROM op_content_calendar WHERE year = ?", [YEAR]);
  await db.execute("DELETE FROM op_permission_grant WHERE grantee_id = ?", [
    GRANTS_ROLE_ID,
  ]);
};
const NO_PERMISSION = "You don't have permission to view this page.";
const menu = async (page: Page) => {
  await page.getByRole("button", { name: "Open menu" }).click();
  const drawer = page.locator(".MuiDrawer-paper");
  await expect(drawer.getByText("Shifts").first()).toBeVisible();
  return drawer;
};
const entry = (page: Page, name: string) =>
  page.locator(".MuiDrawer-paper").getByRole("link", { exact: true, name });

test.describe("Forms and content tools (#1062)", () => {
  test.beforeAll(async ({ playwright }) => {
    await cleanupAllTestData();
    await cleanup();
    for (const v of all) {
      await insertVolunteer(v);
      await assignRole(v.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
    }
    await insertRole(RESULTS_ROLE_ID, "E2E Tools Results");
    await assignRole(formEditor.shiftboardId, ROLE_FORM_EDITOR_ID);
    await assignRole(contentEditor.shiftboardId, ROLE_CONTENT_EDITOR_ID);
    await assignRole(reader.shiftboardId, RESULTS_ROLE_ID);
    await assignRole(admin.shiftboardId, ROLE_ADMIN_ID);
    await insertRole(GRANTS_ROLE_ID, "E2E Tools Grants");
    await assignRole(keeper.shiftboardId, GRANTS_ROLE_ID);

    const api = await playwright.request.newContext({
      baseURL: "http://localhost:3000",
      extraHTTPHeaders: { "x-census-publish": "1" },
    });
    const create = async (year: number, title: string, status: string) => {
      const made = await api.post("/api/forms", {
        data: JSON.stringify({ slug: SLUG, title, year }),
        headers: as(formEditor.shiftboardId),
      });
      const { formId } = await made.json();
      await api.patch(`/api/forms/${formId}`, {
        data: JSON.stringify({
          questions: [{ id: "a", label: "A", type: "text" }],
          resultsRoleIds: [RESULTS_ROLE_ID],
          status,
        }),
        headers: as(formEditor.shiftboardId),
      });
      return formId as number;
    };
    const granted = await api.post("/api/permissions", {
      data: JSON.stringify({
        grant: {
          granteeId: GRANTS_ROLE_ID,
          granteeType: "role",
          permission: "permissions:manage",
          place: "any",
          relationship: "everyone",
          subject: "any",
          windowKey: null,
        },
      }),
      headers: as(admin.shiftboardId),
    });
    expect(granted.status()).toBe(201);
    openId = await create(2091, "E2E Tools Open", "published");
    draftId = await create(2090, "E2E Tools Draft", "draft");
    await api.put(`/api/forms/${openId}`, {
      data: JSON.stringify({ answers: { a: "hi" } }),
      headers: as(plain.shiftboardId),
    });
    await api.dispose();
  });
  test.afterAll(async () => {
    await cleanup();
    await cleanupAllTestData();
    await closePool();
  });

  // item 4
  test("a draft form offers only what works", async ({ page }) => {
    await signInAs(page, reader);
    await page.goto("/forms");
    const draft = page.getByRole("row", { name: "E2E Tools Draft" });
    const open = page.getByRole("row", { name: "E2E Tools Open" });
    await expect(open.getByRole("link", { name: "Answers" })).toBeVisible();
    await expect(draft).toBeVisible();
    await expect(draft.getByRole("link")).toHaveCount(0);
  });

  test("an editor previews a draft and reaches its own answers", async ({
    page,
  }) => {
    await signInAs(page, formEditor);
    await page.goto("/forms");
    const draft = page.getByRole("row", { name: "E2E Tools Draft" });
    await expect(draft.getByRole("link", { name: "Preview" })).toBeVisible();
    await draft.getByRole("link", { name: "Answers" }).click();
    await expect(page.getByText("Answers: E2E Tools Draft")).toBeVisible();
  });

  // item 5
  test("only an Admin is offered adding a role and opening a person", async ({
    page,
  }) => {
    await signInAs(page, formEditor);
    await page.goto(`/forms/${openId}/answers`);
    await expect(page.getByRole("cell", { exact: true, name: plain.playaName })).toBeVisible();
    await expect(page.getByRole("button", { name: /Add role/ })).toHaveCount(0);
    await expect(
      page.getByRole("checkbox", { name: `Tick ${plain.playaName}` })
    ).toHaveCount(0);
    await expect(
      page.getByRole("link", { name: plain.playaName })
    ).toHaveCount(0);

    await page.context().clearCookies();
    await signInAs(page, admin);
    await page.goto(`/forms/${openId}/answers`);
    await expect(page.getByRole("button", { name: /Add role/ })).toBeVisible();
    await expect(
      page.getByRole("link", { name: plain.playaName })
    ).toBeVisible();
  });

  // item 6
  test("every placeholder on the Emails page is explained", async ({ page }) => {
    await signInAs(page, admin);
    await page.goto("/emails");
    await expect(page.getByText("{{count}} =")).toBeVisible();
    await expect(page.getByText("= undefined")).toHaveCount(0);
  });

  // item 7
  test("menu and pages agree for a form editor", async ({ page }) => {
    await signInAs(page, formEditor);
    await menu(page);
    await expect(entry(page, "Forms")).toBeVisible();
    await expect(entry(page, "Emails")).toHaveCount(0);
    await page.goto("/shared-text");
    await expect(page.getByText(NO_PERMISSION)).toBeVisible();
  });

  test("menu and pages agree for a content editor", async ({ page }) => {
    await signInAs(page, contentEditor);
    await menu(page);
    await expect(entry(page, "Emails")).toBeVisible();
    await expect(entry(page, "Forms")).toHaveCount(0);
    await entry(page, "Shared text").click();
    await expect(page.getByText("Shared links and addresses")).toBeVisible();
    await page.goto("/forms");
    await expect(page.getByText(NO_PERMISSION)).toBeVisible();
  });

  // #1068 item 7
  test("someone who may edit permissions finds the page in the menu", async ({
    page,
  }) => {
    await signInAs(page, keeper);
    await menu(page);
    await entry(page, "Permissions").click();
    await page.waitForURL("**/permissions");
    await expect(page.getByText(NO_PERMISSION)).toHaveCount(0);
  });

  test("menu and pages agree for a results role and a volunteer", async ({
    page,
  }) => {
    await signInAs(page, reader);
    await menu(page);
    await expect(entry(page, "Forms")).toBeVisible();

    await page.context().clearCookies();
    await signInAs(page, plain);
    await menu(page);
    for (const name of ["Forms", "Emails", "Shared text", "Permissions"])
      await expect(entry(page, name)).toHaveCount(0);
    await page.goto("/forms");
    await expect(page.getByText(NO_PERMISSION)).toBeVisible();
  });

  test("signed out, Forms asks for sign-in", async ({ page }) => {
    await page.goto("/forms");
    await page.waitForURL(/\/sign-in\?returnTo=%2Fforms/);
  });

  // item 8
  test("a calendar save error shows in the window it belongs to", async ({
    page,
  }) => {
    await signInAs(page, contentEditor);
    await page.goto("/content-calendar");
    await page.getByLabel("Year").fill(String(YEAR));
    await page.getByRole("button", { name: "Add entry" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("What").fill("E2E bad date");
    await dialog.getByLabel(/Release/).fill("some day");
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(dialog.getByRole("alert")).toContainText("That didn't save");
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(page.getByText("That didn't save")).toHaveCount(0);
  });
});
