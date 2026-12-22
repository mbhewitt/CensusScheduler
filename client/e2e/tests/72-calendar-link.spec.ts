import { type APIRequestContext, expect, test } from "@playwright/test";

import {
  ADMIN_VOLUNTEER,
  FUTURE_SHIFT,
  ROLE_ADMIN_ID,
  ROLE_BEHAVIORAL_STANDARDS_ID,
  SHIFT_VOLUNTEER,
} from "../fixtures/test-data";
import {
  assignRole,
  cleanupAllTestData,
  closePool,
  deleteFullShift,
  getPool,
  insertFullShift,
  insertVolunteer,
  insertVolunteerShift,
} from "../helpers/db";
import { buildDeviceCookieValue, DEVICE_COOKIE_NAME } from "../helpers/device";
import {
  buildSessionCookieHeader,
  buildSessionCookieValue,
} from "../helpers/session";

// #798: a volunteer's private calendar link. Its key reads that person's
// shifts and nothing else, is stored only as a hash, and can be turned off.

const me = SHIFT_VOLUNTEER.shiftboardId;
const api = (id: number) => `/api/volunteers/${id}/account/calendar`;
const as = (id: number) => ({ cookie: buildSessionCookieHeader(id) });
const DIR = "/home/mew/Census/sprint-wt/shots/798";

const makeLink = async (request: APIRequestContext) => {
  const res = await request.post(api(me), { headers: as(me) });
  expect(res.status()).toBe(200);
  const url = new URL(((await res.json()) as { url: string }).url);
  return `${url.pathname}${url.search}`;
};

test.describe.serial("calendar link (#798)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    for (const v of [SHIFT_VOLUNTEER, ADMIN_VOLUNTEER]) {
      await insertVolunteer(v);
      await assignRole(v.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
    }
    await assignRole(ADMIN_VOLUNTEER.shiftboardId, ROLE_ADMIN_ID);
    await getPool().execute(
      "UPDATE op_volunteers SET okta_id = 'e2e-798' WHERE shiftboard_id = ?",
      [me]
    );
    await insertFullShift(FUTURE_SHIFT);
    await insertVolunteerShift(me, FUTURE_SHIFT.timePositionId);
    await insertVolunteerShift(
      ADMIN_VOLUNTEER.shiftboardId,
      FUTURE_SHIFT.timePositionId
    );
  });

  test.afterAll(async () => {
    await deleteFullShift(FUTURE_SHIFT);
    await cleanupAllTestData();
    await closePool();
  });

  test("shows my shifts to whoever has the key, until I turn it off", async ({
    request,
  }) => {
    const feed = await makeLink(request);
    const key = new URL(feed, "http://x").searchParams.get("key") ?? "";
    const [[row]] = (await getPool().query(
      "SELECT calendar_token_hash AS hash FROM op_volunteers WHERE shiftboard_id = ?",
      [me]
    )) as unknown as [[{ hash: string }]];
    expect(row.hash).toMatch(/^[0-9a-f]{64}$/);
    expect(row.hash).not.toContain(key);

    // no cookie: a calendar app can't sign in
    const res = await request.get(feed);
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("text/calendar");
    const ics = await res.text();
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(1);
    expect(ics).toContain(`-${me}@`);
    expect(ics).not.toContain(String(ADMIN_VOLUNTEER.shiftboardId));
    for (const v of [SHIFT_VOLUNTEER, ADMIN_VOLUNTEER]) {
      expect(ics).not.toContain(v.email);
      expect(ics).not.toContain(v.playaName);
    }

    expect((await request.get(`${feed}x`)).status()).toBe(404);
    expect(
      (await request.delete(api(me), { headers: as(me) })).status()
    ).toBe(200);
    expect((await request.get(feed)).status()).toBe(404);
  });

  test("only your own, never from a tablet, and only with a Burner Profile", async ({
    request,
  }) => {
    // an admin can't make somebody else's
    const other = await request.post(api(me), {
      headers: as(ADMIN_VOLUNTEER.shiftboardId),
    });
    expect(other.status()).toBe(403);

    // ADMIN_VOLUNTEER has no okta_id
    const passcodeOnly = await request.get(api(ADMIN_VOLUNTEER.shiftboardId), {
      headers: as(ADMIN_VOLUNTEER.shiftboardId),
    });
    expect((await passcodeOnly.json()).available).toBe(false);

    const tablet = await request.post(api(me), {
      headers: {
        cookie: `${buildSessionCookieHeader(me)}; ${DEVICE_COOKIE_NAME}=${buildDeviceCookieValue()}`,
      },
    });
    expect(tablet.status()).toBe(403);
  });

  test("the account page makes a link and shows it once", async ({
    context,
    page,
  }) => {
    await context.addCookies([
      {
        name: "census-session",
        url: process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3104",
        value: buildSessionCookieValue(me),
      },
    ]);
    await page.goto(`/volunteers/${me}/account`);
    await page.getByRole("button", { name: "Make link" }).click();
    await expect(page.getByLabel("Your calendar link")).toHaveValue(/key=/);
    for (const [size, width, height] of [
      ["phone", 390, 844],
      ["tablet", 1024, 768],
      ["desktop", 1440, 900],
    ] as const) {
      await page.setViewportSize({ height, width });
      await page.getByLabel("Your calendar link").scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${DIR}/calendar-link-${size}.png` });
    }
    await page.reload();
    await expect(page.getByText("You have a link.")).toBeVisible();
    await expect(page.getByLabel("Your calendar link")).toHaveCount(0);
  });
});
