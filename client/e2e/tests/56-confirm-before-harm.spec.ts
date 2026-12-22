import { expect, test } from "@playwright/test";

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
  ROLE_BEHAVIORAL_STANDARDS_ID,
  ROLE_SUPER_ADMIN_ID,
  signInAs,
} from "../fixtures/test-data";

// UX-04/05/06/07/36/59: an action that can't be quietly undone asks first,
// and Cancel really does nothing.
const admin = makeTestVolunteer({
  shiftboardId: 9_000_560,
  playaName: "E2E Confirm Admin",
  worldName: "Confirm Admin",
  email: "e2e-confirm-admin@test.local",
  passcode: "5600",
});
const person = makeTestVolunteer({
  shiftboardId: 9_000_561,
  playaName: "E2E Confirm Person",
  worldName: "Confirm Person",
  email: "e2e-confirm-person@test.local",
  passcode: "5610",
});
const ROLE_ID = 9_000_562;
const ROLE = "E2E Confirm Role";
const SLUG = "e2e-confirm";
const ENTRY = "E2E Confirm Entry";

const count = async (sql: string, params: (number | string)[] = []) => {
  const [rows] = await getPool().query(sql, params);
  return Number((rows as { n: number }[])[0].n);
};
const holds = (who: number, roleId: number) =>
  count(
    "SELECT COUNT(*) AS n FROM op_volunteer_roles WHERE shiftboard_id = ? AND role_id = ? AND remove_role = false",
    [who, roleId]
  );
const cleanup = async () => {
  const db = getPool();
  for (const table of ["op_form_responses", "op_form_decisions"])
    await db.query(
      `DELETE x FROM ${table} x JOIN op_forms f USING (form_id) WHERE f.slug = ?`,
      [SLUG]
    );
  await db.query("DELETE FROM op_forms WHERE slug = ?", [SLUG]);
  await db.query("DELETE FROM op_email_queue WHERE `to` = ?", [person.email]);
  await db.query("DELETE FROM op_content_calendar WHERE title = ?", [ENTRY]);
  await db.query(
    "DELETE FROM op_permission_grant WHERE grantee_type = 'role' AND grantee_id = ?",
    [ROLE_ID]
  );
};

test.describe("Confirm before harm", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await cleanup();
    await insertVolunteer(admin);
    await assignRole(admin.shiftboardId, ROLE_SUPER_ADMIN_ID);
    await assignRole(admin.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
    await insertVolunteer(person);
    await insertRole(ROLE_ID, ROLE);
  });

  test.afterAll(async () => {
    await cleanup();
    await cleanupAllTestData();
    await closePool();
  });

  test("a click in a person's roles list asks first", async ({ page }) => {
    await signInAs(page, admin);
    await page.goto(`/volunteers/${person.shiftboardId}/info`);
    const dialog = page.getByRole("dialog");

    await page.getByText(ROLE, { exact: true }).click();
    await expect(dialog).toContainText(`Give ${person.playaName}`);
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog).toBeHidden();
    expect(await holds(person.shiftboardId, ROLE_ID)).toBe(0);

    await page.getByText(ROLE, { exact: true }).click();
    await dialog.getByRole("button", { name: "Add role" }).click();
    await expect(page.getByText(/has been added/)).toBeVisible();
    expect(await holds(person.shiftboardId, ROLE_ID)).toBe(1);
  });

  test("a form decision that emails and grants a role asks first", async ({
    page,
  }) => {
    const db = getPool();
    const [insert] = await db.query(
      `INSERT INTO op_forms (slug, year, title, questions, decisions, status)
      VALUES (?, 2099, 'E2E Confirm Form', '[]', ?, 'published')`,
      [
        SLUG,
        JSON.stringify([
          {
            key: "camp",
            label: "Camp",
            options: [
              { email: true, label: "Accepted", roleId: ROLE_ID, value: "yes" },
            ],
          },
        ]),
      ]
    );
    const formId = (insert as { insertId: number }).insertId;
    await db.query(
      "INSERT INTO op_form_responses (form_id, shiftboard_id, answers) VALUES (?, ?, '{}')",
      [formId, person.shiftboardId]
    );
    await db.query("DELETE FROM op_volunteer_roles WHERE role_id = ?", [
      ROLE_ID,
    ]);
    const decisions = () =>
      count("SELECT COUNT(*) AS n FROM op_form_decisions WHERE form_id = ?", [
        formId,
      ]);
    const emails = () =>
      count("SELECT COUNT(*) AS n FROM op_email_queue WHERE category = ?", [
        `form-decision:${formId}:camp:yes`,
      ]);

    await signInAs(page, admin);
    await page.goto(`/forms/${formId}/answers`);
    const choose = async () => {
      await page
        .getByRole("row")
        .filter({ hasText: person.playaName })
        .getByRole("combobox")
        .click();
      await page.getByRole("option", { name: "Accepted" }).click();
    };
    const dialog = page.getByRole("dialog");

    await choose();
    await expect(dialog).toContainText("They are emailed");
    await expect(dialog).toContainText(ROLE);
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog).toBeHidden();
    expect(await decisions()).toBe(0);
    expect(await holds(person.shiftboardId, ROLE_ID)).toBe(0);
    expect(await emails()).toBe(0);

    // queued only: nothing in the suite sends the queue
    await choose();
    await dialog.getByRole("button", { name: "Save and email them" }).click();
    await expect(page.getByText(/they will be emailed/)).toBeVisible();
    expect(await decisions()).toBe(1);
    expect(await holds(person.shiftboardId, ROLE_ID)).toBe(1);
    expect(await emails()).toBe(1);
  });

  test("deleting a calendar entry asks first and says so", async ({ page }) => {
    const year = new Date().getFullYear() + 1;
    await getPool().query(
      "INSERT INTO op_content_calendar (year, title, status) VALUES (?, ?, 'todo')",
      [year, ENTRY]
    );
    const entries = () =>
      count("SELECT COUNT(*) AS n FROM op_content_calendar WHERE title = ?", [
        ENTRY,
      ]);
    await signInAs(page, admin);
    await page.goto("/content-calendar");
    await page
      .getByRole("row")
      .filter({ hasText: ENTRY })
      .getByRole("button", { name: "Edit" })
      .click();
    const ask = page
      .getByRole("dialog")
      .filter({ hasText: "There is no undo" });

    await page.getByRole("button", { name: "Delete", exact: true }).click();
    await ask.getByRole("button", { name: "Cancel" }).click();
    await expect(ask).toBeHidden();
    expect(await entries()).toBe(1);

    await page.getByRole("button", { name: "Delete", exact: true }).click();
    await ask.getByRole("button", { name: "Delete entry" }).click();
    await expect(page.getByText(`${ENTRY} deleted`)).toBeVisible();
    expect(await entries()).toBe(0);
  });

  test("standards: no Decline once signed, and Decline asks first", async ({
    page,
  }) => {
    await signInAs(page, admin);
    await page.goto(`/roles/behavioral-standards/${admin.shiftboardId}`);
    await expect(page.getByText(/This agreement is signed/)).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Decline agreement" })
    ).toHaveCount(0);

    // person has not signed: the gate sends them to this page
    await page.context().clearCookies();
    await page.goto("/sign-in");
    await signInAs(page, person);
    await page.goto(`/roles/behavioral-standards/${person.shiftboardId}`);
    const dialog = page.getByRole("dialog");
    const decline = page.getByRole("button", { name: "Decline agreement" });
    const rows = () =>
      count(
        "SELECT COUNT(*) AS n FROM op_volunteer_roles WHERE shiftboard_id = ? AND role_id = ?",
        [person.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID]
      );

    await decline.click();
    await expect(dialog).toContainText("Declining signs you out");
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog).toBeHidden();
    expect(await rows()).toBe(0);

    await decline.click();
    await dialog.getByRole("button", { name: "Decline and sign out" }).click();
    await page.waitForURL(/\/sign-in/);
    expect(await rows()).toBe(1);
    expect(await holds(person.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID)).toBe(
      0
    );
  });

  test("withdrawing a signature asks first", async ({ page }) => {
    await getPool().query(
      "DELETE FROM op_volunteer_roles WHERE shiftboard_id = ? AND role_id = ?",
      [person.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID]
    );
    await assignRole(person.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
    const signed = () =>
      holds(person.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
    await signInAs(page, person);
    await page.goto(`/roles/behavioral-standards/${person.shiftboardId}`);
    const dialog = page.getByRole("dialog");
    const withdraw = page.getByRole("button", { name: "Withdraw signature" });

    await withdraw.click();
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog).toBeHidden();
    expect(await signed()).toBe(1);

    await withdraw.click();
    await dialog.getByRole("button", { name: "Withdraw and sign out" }).click();
    await page.waitForURL(/\/sign-in/);
    expect(await signed()).toBe(0);
  });

  test("delete role says what else uses the role", async ({
    page,
    request,
  }) => {
    await getPool().query(
      "INSERT INTO op_permission_grant (permission, grantee_type, grantee_id) VALUES ('reviews:view', 'role', ?)",
      [ROLE_ID]
    );
    const usage = async (who: number) =>
      (
        await (
          await request.get(`/api/roles/${ROLE_ID}?usage=1`, {
            headers: { Cookie: buildSessionCookieHeader(who) },
          })
        ).json()
      ).usage;
    const lines = await usage(admin.shiftboardId);
    expect(lines).toContain("Permissions it grants: reviews:view");
    expect(lines.join()).toContain("Forms: E2E Confirm Form (2099)");
    expect(await usage(person.shiftboardId)).toBeUndefined();

    await signInAs(page, admin);
    await page.goto("/roles");
    await page
      .getByRole("row")
      .filter({ hasText: ROLE })
      .getByRole("button")
      .last()
      .click();
    await page.getByRole("menuitem", { name: "Delete role" }).click();
    await expect(page.getByRole("dialog")).toContainText(
      "Permissions it grants"
    );
  });

  test("clearing the shared drawing asks first, and stays cleared", async ({
    page,
  }) => {
    const image = async () => {
      const [rows] = await getPool().query(
        "SELECT image_url FROM op_doodles WHERE id = 1"
      );
      return (rows as { image_url: string }[])[0].image_url;
    };
    await signInAs(page, admin);
    await page.goto("/doodle");
    const canvas = page.locator("canvas");
    await expect(canvas).toBeVisible();
    // the loading cover is gone
    await expect(page.locator(".MuiBackdrop-root")).toBeHidden();
    const box = (await canvas.boundingBox())!;
    expect(box.height).toBeGreaterThan(200); // the title doesn't squeeze it
    const drawn = page.waitForResponse(
      (r) => r.url().endsWith("/api/doodle") && r.request().method() === "PATCH"
    );
    await page.mouse.move(box.x + 20, box.y + 20);
    await page.mouse.down();
    await page.mouse.move(box.x + 120, box.y + 80, { steps: 5 });
    await page.mouse.up();
    await drawn;
    const picture = await image();

    const clear = page.getByRole("button", { name: "Clear", exact: true });
    const dialog = page.getByRole("dialog");
    await clear.click();
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog).toBeHidden();
    expect(await image()).toBe(picture);

    await clear.click();
    await dialog.getByRole("button", { name: "Clear drawing" }).click();
    await expect.poll(image).not.toBe(picture);
    // what was saved is blank, not the drawing from before the clear
    const painted = await page.evaluate(
      async (url) => {
        const picture = new Image();
        picture.src = url;
        await picture.decode();
        const scratch = document.createElement("canvas");
        scratch.width = picture.width;
        scratch.height = picture.height;
        const context = scratch.getContext("2d")!;
        context.drawImage(picture, 0, 0);
        return context
          .getImageData(0, 0, scratch.width, scratch.height)
          .data.some((value) => value !== 0);
      },
      await image()
    );
    expect(painted).toBe(false);
  });
});
