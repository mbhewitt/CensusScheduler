// #702: gear assigned to shift times, with a warning when more is wanted at
// once than there is. Admins assign; the shift's leads see it.

import { expect, test, type APIRequestContext } from "@playwright/test";

import {
  assignRole,
  cleanupAllTestData,
  closePool,
  getPool,
  insertFullShift,
  insertVolunteer,
  insertVolunteerShift,
} from "../helpers/db";
import { buildSessionCookieHeader } from "../helpers/session";
import {
  ADMIN_VOLUNTEER,
  FUTURE_SHIFT,
  makeTestVolunteer,
  ROLE_SUPER_ADMIN_ID,
  SHIFT_VOLUNTEER,
  signInAs,
} from "../fixtures/test-data";

// overlaps FUTURE_SHIFT by two hours
const LATER = {
  ...FUTURE_SHIFT,
  shiftNameId: 9_000_901,
  shiftName: "E2E Overlapping Shift",
  shiftTimesId: 9_000_902,
  timePositionId: 9_000_903,
  startTime: FUTURE_SHIFT.startTime.replace("10:00", "12:00"),
  endTime: FUTURE_SHIFT.endTime.replace("14:00", "16:00"),
};
const lead = makeTestVolunteer({
  shiftboardId: 9_000_904,
  playaName: "E2E Lead",
  worldName: "Lead Tester",
  email: "e2e-lead@test.local",
  passcode: "9040",
});
const LEAD_POSITION = 9_000_905;
const LEAD_SLOT = 9_000_906;

const call = (
  request: APIRequestContext,
  method: "delete" | "get" | "post",
  url: string,
  as: number,
  body?: object
) =>
  request[method](url, {
    data: body && JSON.stringify(body),
    headers: { cookie: buildSessionCookieHeader(as) },
  });

const shiftUrl = (timeId: number) => `/api/shifts/${timeId}/resources`;

const wipe = async () => {
  const db = getPool();
  await db.execute("DELETE FROM op_resource_shifts");
  await db.execute("DELETE FROM op_resources WHERE name LIKE 'E2E %'");
  await cleanupAllTestData();
};

test.describe("resources (#702)", () => {
  const admin = ADMIN_VOLUNTEER.shiftboardId;
  let beast = 0;

  test.beforeAll(async () => {
    const db = getPool();
    await wipe();
    for (const v of [ADMIN_VOLUNTEER, SHIFT_VOLUNTEER, lead]) {
      await insertVolunteer(v);
    }
    await assignRole(admin, ROLE_SUPER_ADMIN_ID);
    // signed the behavioral standards, or every page redirects there
    await assignRole(admin, 1_000_012);
    await insertFullShift(FUTURE_SHIFT);
    await insertFullShift(LATER);
    await db.execute(
      "INSERT INTO op_position_type (position_type_id, position, `lead`, create_position) VALUES (?, 'E2E Lead Position', 1, 1)",
      [LEAD_POSITION]
    );
    await db.execute(
      "INSERT INTO op_shift_time_position (time_position_id, shift_times_id, position_type_id, slots) VALUES (?, ?, ?, 1)",
      [LEAD_SLOT, FUTURE_SHIFT.shiftTimesId, LEAD_POSITION]
    );
    await insertVolunteerShift(lead.shiftboardId, LEAD_SLOT);
    await insertVolunteerShift(
      SHIFT_VOLUNTEER.shiftboardId,
      FUTURE_SHIFT.timePositionId
    );
  });

  test.afterAll(async () => {
    await wipe();
    await closePool();
  });

  test("only admins keep the catalogue", async ({ request }) => {
    const item = { name: "E2E DataBeast", quantity: 1, type: "kit" };
    for (const who of [lead.shiftboardId, SHIFT_VOLUNTEER.shiftboardId]) {
      expect(
        (await call(request, "post", "/api/resources", who, item)).status()
      ).toBe(403);
      expect((await call(request, "get", "/api/resources", who)).status()).toBe(
        403
      );
    }
    expect(
      (
        await call(request, "post", "/api/resources", admin, {
          ...item,
          quantity: 0,
        })
      ).status()
    ).toBe(400);
    const made = await call(request, "post", "/api/resources", admin, item);
    expect(made.status()).toBe(201);
    beast = (await made.json()).id;
  });

  test("warns when two overlapping shifts want the one unit", async ({
    request,
  }) => {
    const assign = (timeId: number, who = admin) =>
      call(request, "post", shiftUrl(timeId), who, {
        quantity: 1,
        resourceId: beast,
      });
    expect(
      (await assign(FUTURE_SHIFT.shiftTimesId, lead.shiftboardId)).status()
    ).toBe(403);
    expect((await assign(FUTURE_SHIFT.shiftTimesId)).status()).toBe(200);
    const read = async (who: number) =>
      call(request, "get", shiftUrl(FUTURE_SHIFT.shiftTimesId), who);
    expect((await (await read(admin)).json()).assigned).toMatchObject([
      { inUse: 1, name: "E2E DataBeast", quantity: 1, taken: 1 },
    ]);
    // booked anyway, and flagged
    expect((await assign(LATER.shiftTimesId)).status()).toBe(200);
    expect((await (await read(admin)).json()).assigned[0].inUse).toBe(2);

    // the lead sees it without the catalogue; a plain volunteer on it doesn't
    const seen = await (await read(lead.shiftboardId)).json();
    expect(seen.assigned).toHaveLength(1);
    expect(seen.catalogue).toBeNull();
    expect((await read(SHIFT_VOLUNTEER.shiftboardId)).status()).toBe(403);
  });

  test("shows on the shift page and comes off", async ({ page }) => {
    await signInAs(page, ADMIN_VOLUNTEER);
    await page.goto(`/shifts/${FUTURE_SHIFT.shiftTimesId}/volunteers`);
    await expect(page.getByText("Double-booked: E2E DataBeast.")).toBeVisible();
    await page.getByRole("button", { name: "Remove E2E DataBeast" }).click();
    await expect(page.getByText("None assigned.")).toBeVisible();

    await page.getByRole("combobox", { name: "Resource" }).click();
    await page.getByRole("option", { name: "E2E DataBeast" }).click();
    await page.getByRole("button", { name: "Assign" }).click();
    await expect(page.getByText("Double-booked: E2E DataBeast.")).toBeVisible();

    await page.goto("/resources");
    await expect(
      page.getByRole("heading", { name: "E2E DataBeast" })
    ).toBeVisible();
    await expect(page.getByText("Double-booked").first()).toBeVisible();
    await page.getByRole("button", { name: "Delete E2E DataBeast" }).click();
    await page.getByRole("button", { exact: true, name: "Delete" }).click();
    await expect(page.getByText("No resources yet.")).toBeVisible();
  });
});
