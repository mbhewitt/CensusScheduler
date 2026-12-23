import { expect, request, test } from "@playwright/test";
import {
  insertVolunteer,
  assignRole,
  closePool,
  cleanupAllTestData,
} from "../helpers/db";
import {
  ADMIN_VOLUNTEER,
  IDS,
  ROLE_ADMIN_ID,
  ROLE_BEHAVIORAL_STANDARDS_ID,
  makeTestVolunteer,
  signInAs,
} from "../fixtures/test-data";
import { buildSessionCookieHeader } from "../helpers/session";

// Sign-in now lands on /volunteers/{id}/info (the canonical VIP page); the
// legacy /account URL server-redirects there (see 21-account-redirects-to-info).
// In-app playa-name editing was removed with that move — name changes go to the
// external Burner Profile — so the old "update playa name" test is gone. Camping
// location is edited from the checklist's plans item, which opens My profile
// (#815); the field still auto-saves on blur.

const volunteer = makeTestVolunteer({
  shiftboardId: IDS.updateVolunteer,
  playaName: "E2E UpdateMe",
  worldName: "Update Tester",
  email: "e2e-update@test.local",
  passcode: "2222",
  // No camping location yet: on playa the plans item is camping-only (#646),
  // so a location would mark it done and fold it into "completed items".
  location: "",
});

test.describe("Volunteer Account Update", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await insertVolunteer(volunteer);
    await assignRole(volunteer.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
    await insertVolunteer(ADMIN_VOLUNTEER);
    await assignRole(ADMIN_VOLUNTEER.shiftboardId, ROLE_ADMIN_ID);
  });

  test.afterAll(async () => {
    await cleanupAllTestData();
    await closePool();
  });

  test("should display current account info after sign in", async ({
    page,
  }) => {
    await signInAs(page, volunteer);

    // Signed in, Home is the checklist; the profile pop-up shows the account.
    await page.goto("/#profile");
    await expect(
      page.getByRole("dialog").getByText("E2E UpdateMe").first()
    ).toBeVisible({ timeout: 10_000 });
  });

  test("should update location field", async ({ page }) => {
    await signInAs(page, volunteer);

    // Home is read-only; the plans button opens My profile in edit mode. The
    // field has no label (targeted by its placeholder) and saves on blur.
    await page.getByRole("button", { name: "Add my plans" }).click();
    const locationField = page.getByPlaceholder(/camp at/i);
    await expect(locationField).toBeVisible({ timeout: 10_000 });
    await locationField.fill("New Camp at 7:00 & G");
    await locationField.blur();

    await expect(page.getByText(/camping location.*updated/i)).toBeVisible({
      timeout: 5_000,
    });
  });

  // every save answered 500: a "?" in an SQL comment took a parameter
  test("should save the account, and a new email clears the bounced flag", async () => {
    const account = `/api/volunteers/${volunteer.shiftboardId}/account`;
    const admin = await request.newContext({
      baseURL: "http://localhost:3000",
      extraHTTPHeaders: {
        Cookie: buildSessionCookieHeader(ADMIN_VOLUNTEER.shiftboardId),
      },
    });
    const read = async () => (await admin.get(account)).json();
    const save = async (changes: object) => {
      const res = await admin.patch(account, {
        data: JSON.stringify({ ...(await read()), ...changes }),
      });
      expect(res.status()).toBe(200);
    };
    await save({ emailBounced: true, notes: "synthetic: admin note" });
    const saved = await read();
    expect(saved).toMatchObject({
      email: volunteer.email,
      notes: "synthetic: admin note",
      playaName: volunteer.playaName,
      worldName: volunteer.worldName,
    });
    expect(saved.emailBouncedAt).not.toBeNull();
    await save({ email: "e2e-update-2@test.local" });
    expect(await read()).toMatchObject({
      email: "e2e-update-2@test.local",
      emailBouncedAt: null,
    });
  });
});
