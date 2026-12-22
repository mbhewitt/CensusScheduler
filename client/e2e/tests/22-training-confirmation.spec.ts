// /api/training/confirmation/[code] sanity tests.
//
// Seeds two volunteers (one to assign the role to; one for an admin
// session) and uses the "Census Basics" training row that ships with the
// schema seed (code XQDDG, role_id 2000001). Confirms GET → 200 with
// expected shape, POST → 201 + role written, GET-after-POST →
// alreadyConfirmed:true, POST is idempotent.

import { test, expect, request } from "@playwright/test";

import {
  assignRole,
  closePool,
  cleanupAllTestData,
  getPool,
  insertVolunteer,
} from "../helpers/db";
import { buildSessionCookieHeader } from "../helpers/session";
import {
  IDS,
  makeTestVolunteer,
  ROLE_BEHAVIORAL_STANDARDS_ID,
  signInAs,
} from "../fixtures/test-data";

const TRAINING_CODE = "XQDDG";
const TRAINING_ROLE_ID = 2000001;

const seedVolunteer = makeTestVolunteer({
  shiftboardId: IDS.volunteer1,
  playaName: "E2E TrainingProbe",
  worldName: "Training Probe",
  email: "e2e-training@test.local",
  passcode: "0000",
});

test.describe("Training confirmation endpoint", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await insertVolunteer(seedVolunteer);
    // ensure the training role/training row exist (idempotent re-seed)
    const db = getPool();
    await db.execute(
      `INSERT IGNORE INTO op_roles (role_id, role, display, create_role, delete_role, role_src)
       VALUES (?, 'TrainingCensusBasicsComplete', 0, 1, 0, 'tablet')`,
      [TRAINING_ROLE_ID]
    );
    await db.execute(
      `INSERT IGNORE INTO op_trainings (training_name, role_id, code, url, create_training)
       VALUES ('Census Basics', ?, ?, '', 1)`,
      [TRAINING_ROLE_ID, TRAINING_CODE]
    );
    // make sure the volunteer doesn't already hold the role from a prior run
    await db.execute(
      `DELETE FROM op_volunteer_roles WHERE shiftboard_id = ? AND role_id = ?`,
      [seedVolunteer.shiftboardId, TRAINING_ROLE_ID]
    );
  });

  test.afterAll(async () => {
    const db = getPool();
    await db.execute(
      `DELETE FROM op_volunteer_roles WHERE shiftboard_id = ? AND role_id = ?`,
      [seedVolunteer.shiftboardId, TRAINING_ROLE_ID]
    );
    await cleanupAllTestData();
    await closePool();
  });

  async function authedContext() {
    return request.newContext({
      baseURL: "http://localhost:3000",
      extraHTTPHeaders: {
        Cookie: buildSessionCookieHeader(seedVolunteer.shiftboardId),
      },
    });
  }

  test("GET with valid code returns training + alreadyConfirmed=false", async () => {
    const ctx = await authedContext();
    const res = await ctx.get(
      `/api/training/confirmation/${TRAINING_CODE}`
    );
    expect(res.status()).toBe(200);
    const body = await res.json();
    await ctx.dispose();

    expect(body.training.name).toBe("Census Basics");
    expect(body.training.roleId).toBe(TRAINING_ROLE_ID);
    expect(body.training.roleName).toBe("TrainingCensusBasicsComplete");
    expect(body.volunteer.playaName).toBe(seedVolunteer.playaName);
    expect(body.alreadyConfirmed).toBe(false);
    expect(Array.isArray(body.availableShifts)).toBe(true);
  });

  test("GET with unknown code returns 404", async () => {
    const ctx = await authedContext();
    const res = await ctx.get(
      `/api/training/confirmation/this-code-does-not-exist`
    );
    const status = res.status();
    await ctx.dispose();
    expect(status).toBe(404);
  });

  // #973: a failed request used to bounce between this page and sign-in forever
  test.describe("page", () => {
    test.beforeAll(async () => {
      await assignRole(
        seedVolunteer.shiftboardId,
        ROLE_BEHAVIORAL_STANDARDS_ID
      );
    });

    test("unknown code says so and stays put", async ({ page }) => {
      await signInAs(page, seedVolunteer);
      await page.goto("/training/confirmation/NOPE");
      await expect(page.getByText("code isn’t valid")).toBeVisible();
      await expect(
        page.getByRole("link", { name: "Back to your volunteer checklist" })
      ).toHaveAttribute(
        "href",
        `/volunteers/${seedVolunteer.shiftboardId}/info`
      );
      await page.waitForTimeout(2_000);
      expect(page.url()).toContain("/training/confirmation/NOPE");
    });

    test("a server error offers Retry, which recovers", async ({ page }) => {
      await signInAs(page, seedVolunteer);
      const url = `**/api/training/confirmation/${TRAINING_CODE}*`;
      await page.route(url, (route) => route.fulfill({ status: 500 }));
      await page.goto(`/training/confirmation/${TRAINING_CODE}`);
      await expect(
        page.getByText("couldn’t confirm this training")
      ).toBeVisible();
      expect(page.url()).toContain(`/training/confirmation/${TRAINING_CODE}`);
      await page.unroute(url);
      await page.getByRole("button", { name: "Retry" }).click();
      await expect(
        page.getByText("for confirming completion of Census Basics")
      ).toBeVisible();
    });

    test("an expired session goes to sign-in and stays there", async ({
      page,
    }) => {
      await signInAs(page, seedVolunteer);
      await page.route("**/api/training/confirmation/**", (route) =>
        route.fulfill({ status: 401 })
      );
      await page.goto(`/training/confirmation/${TRAINING_CODE}`);
      await page.waitForURL(/\/sign-in\?returnTo=/);
      await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
      await page.waitForTimeout(2_000);
      expect(page.url()).toContain("/sign-in");
    });
  });

  test("unauthenticated request gets 401 (withAuth gate)", async ({
    request: req,
  }) => {
    const res = await req.get(`/api/training/confirmation/${TRAINING_CODE}`);
    expect(res.status()).toBe(401);
  });

  test("POST assigns the role; subsequent GET shows alreadyConfirmed; idempotent", async () => {
    const ctx = await authedContext();

    const post = await ctx.post(`/api/training/confirmation/${TRAINING_CODE}`, {
      data: { shiftboardId: seedVolunteer.shiftboardId },
    });
    expect([200, 201]).toContain(post.status());

    const get = await ctx.get(
      `/api/training/confirmation/${TRAINING_CODE}`
    );
    expect(get.status()).toBe(200);
    const body = await get.json();
    expect(body.alreadyConfirmed).toBe(true);

    const post2 = await ctx.post(`/api/training/confirmation/${TRAINING_CODE}`, {
      data: { shiftboardId: seedVolunteer.shiftboardId },
    });
    expect([200, 201]).toContain(post2.status());

    await ctx.dispose();
  });
});
