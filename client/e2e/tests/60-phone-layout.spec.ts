import { test, expect, type Page } from "@playwright/test";

import {
  assignRole,
  closePool,
  cleanupAllTestData,
  insertVolunteer,
  getPool,
} from "../helpers/db";
import {
  IDS,
  ROLE_BEHAVIORAL_STANDARDS_ID,
  makeTestVolunteer,
  signInAs,
  signInAsBuiltinAdmin,
} from "../fixtures/test-data";

// #268: portrait phones. No sideways page scroll, nothing cut off, thumb-sized
// buttons, wide tables scroll in their own box.
const volunteer = makeTestVolunteer({
  shiftboardId: IDS.volunteer1,
  playaName: "E2E Narrow",
  passcode: "1234",
});
const LONG_TITLE =
  "Census Volunteer Interest and Availability Questionnaire for Returning Volunteers";
const SLUG = "e2e-phone-layout";
let formId = 0;

const overflow = (page: Page) =>
  page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth
  );

test.beforeAll(async () => {
  await cleanupAllTestData();
  await insertVolunteer(volunteer);
  // unsigned volunteers are sent to the standards page instead
  await assignRole(volunteer.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
  const db = getPool();
  await db.query("DELETE FROM op_forms WHERE slug = ?", [SLUG]);
  const [ins] = await db.query(
    `INSERT INTO op_forms (slug, year, title, questions, status, changed_by)
     VALUES (?, 2099, ?, '[]', 'published', -9)`,
    [SLUG, LONG_TITLE]
  );
  formId = (ins as { insertId: number }).insertId;
});

test.afterAll(async () => {
  await getPool().query("DELETE FROM op_forms WHERE slug = ?", [SLUG]);
  await cleanupAllTestData();
  await closePool();
});

test.use({ viewport: { width: 360, height: 740 } });

test("signed out: sign-in and create account fit the screen (UX-26)", async ({
  page,
}) => {
  for (const url of ["/sign-in", "/volunteers/account/create"]) {
    await page.goto(url);
    await expect(page.locator(".MuiCard-root")).toBeVisible();
    await expect.poll(() => overflow(page), { message: url }).toBe(0);
  }
  const create = page.getByRole("button", { name: "Create account" });
  expect((await create.boundingBox())!.height).toBeGreaterThanOrEqual(44);
});

test("a long title grows the banner instead of being cut off (UX-33)", async ({
  page,
}) => {
  await signInAs(page, volunteer);
  await page.goto(`/forms/${formId}`);
  const title = page.getByRole("heading", { level: 1, name: LONG_TITLE });
  await expect(title).toBeVisible();
  // 64px is the fixed header
  expect((await title.boundingBox())!.y).toBeGreaterThanOrEqual(64);
  await expect.poll(() => overflow(page)).toBe(0);
});

test("My profile pop-up keeps the passcode buttons on screen (UX-14)", async ({
  page,
}) => {
  await signInAs(page, volunteer);
  await page.goto(`/volunteers/${volunteer.shiftboardId}/info`);
  await page.getByRole("button", { name: "Account menu" }).click();
  await page.getByRole("menuitem", { name: "My profile" }).click();
  const dialog = page.getByRole("dialog");
  const update = dialog.getByRole("button", { name: /passcode/i }).last();
  await update.scrollIntoViewIfNeeded();
  const button = (await update.boundingBox())!;
  const box = (await dialog.boundingBox())!;
  expect(button.x + button.width).toBeLessThanOrEqual(box.x + box.width);
  expect(button.height).toBeGreaterThanOrEqual(44);
  const help = dialog.getByText("This passcode is for signing in");
  expect((await help.boundingBox())!.width).toBeGreaterThan(180);
});

test("admin: contact fields stack and wide tables scroll in their own box (UX-32)", async ({
  page,
}) => {
  await signInAsBuiltinAdmin(page);

  await page.goto("/contact");
  await expect(page.getByText("Contact Census")).toBeVisible();
  const name = (await page.getByRole("textbox", { name: "Name" }).boundingBox())!;
  const email = (await page.getByRole("textbox", { name: "Email" }).boundingBox())!;
  expect(email.y).toBeGreaterThan(name.y + name.height);

  // a button beside other content is not squeezed to a letter wide
  await page.goto("/doodle");
  const clear = page.getByRole("button", { name: "Clear" });
  await expect(clear).toBeVisible();
  expect((await clear.boundingBox())!.height).toBeLessThan(80);

  for (const url of ["/logs", "/content-calendar"]) {
    await page.goto(url);
    await expect(page.locator(".MuiTableContainer-root").first()).toBeVisible();
    await expect.poll(() => overflow(page), { message: url }).toBe(0);
  }
});
