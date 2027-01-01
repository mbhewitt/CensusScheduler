import { test, expect, type APIRequestContext } from "@playwright/test";

import {
  cleanupAllTestData,
  closePool,
  getPool,
  insertFullShift,
  deleteVolunteerShift,
  insertVolunteer,
  insertVolunteerShift,
} from "../helpers/db";
import {
  buildSessionCookieHeader,
  buildSessionCookieValue,
} from "../helpers/session";
import { FUTURE_SHIFT, makeTestVolunteer } from "../fixtures/test-data";

// #869: shifts on/after a release row's embargo_from are hidden from
// non-admins and refused for sign-up until release_at; admins see them
// flagged; off-playa meetings are exempt.
const MEETING = {
  ...FUTURE_SHIFT,
  categoryId: 9_000_500,
  categoryName: "E2E Release Meeting Category",
  shiftNameId: 9_000_501,
  shiftName: "E2E Release Meeting",
  shiftTimesId: 9_000_502,
  positionTypeId: 9_000_503,
  positionName: "E2E Release Attendee",
  timePositionId: 9_000_504,
  offPlaya: true,
};
const volunteer = makeTestVolunteer({
  shiftboardId: 9_000_505,
  playaName: "E2E ReleaseViewer",
  worldName: "Release Viewer",
  email: "e2e-release-viewer@test.local",
  passcode: "5050",
});
const ADMIN = 1; // builtin SuperAdmin
const shiftDate = FUTURE_SHIFT.startTime.slice(0, 10);

const as = (id: number) => ({ cookie: buildSessionCookieHeader(id) });
const shifts = async (request: APIRequestContext, id: number) =>
  (await (
    await request.get("/api/shifts?filter=all", { headers: as(id) })
  ).json()) as { id: number; embargoedUntil: string | null }[];
// the page for one shift, which old links open directly
const shiftPage = (request: APIRequestContext, id: number, timeId: number) =>
  request.get(`/api/shifts/${timeId}/volunteers`, { headers: as(id) });
const setRelease = async (releaseAt: string) => {
  await getPool().execute("DELETE FROM op_shift_release");
  await getPool().execute(
    "INSERT INTO op_shift_release (embargo_from, release_at, announced_at) VALUES (?, ?, NOW())",
    [shiftDate, releaseAt]
  );
};

test.describe("shift release embargo (#869)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await insertFullShift(FUTURE_SHIFT);
    await insertFullShift(MEETING);
    await insertVolunteer(volunteer);
  });

  test.afterAll(async () => {
    await getPool().execute("DELETE FROM op_shift_release");
    await cleanupAllTestData();
    await closePool();
  });

  test("before release: hidden from volunteers, flagged for admins, sign-up refused", async ({
    request,
  }) => {
    await setRelease("2099-12-31 09:00:00");
    const mine = await shifts(request, volunteer.shiftboardId);
    expect(
      mine.find((s) => s.id === FUTURE_SHIFT.shiftTimesId)
    ).toBeUndefined();
    expect(mine.find((s) => s.id === MEETING.shiftTimesId)).toBeTruthy();

    const admins = await shifts(request, ADMIN);
    expect(
      admins.find((s) => s.id === FUTURE_SHIFT.shiftTimesId)?.embargoedUntil
    ).toMatch(/^2099-12-31 09:00/);

    const pre = await request.post(
      `/api/shifts/${FUTURE_SHIFT.shiftTimesId}/volunteers/preflight`,
      {
        headers: as(volunteer.shiftboardId),
        data: JSON.stringify({
          shiftboardId: volunteer.shiftboardId,
          timePositionId: FUTURE_SHIFT.timePositionId,
        }),
      }
    );
    const { blockers } = await pre.json();
    expect(blockers.map((b: { code: string }) => b.code)).toContain(
      "embargoed"
    );
  });

  test("before release: an old link shows one shift only to admins and whoever is on it", async ({
    baseURL,
    context,
    page,
    request,
  }) => {
    await setRelease("2099-12-31 09:00:00");
    const me = volunteer.shiftboardId;
    const id = FUTURE_SHIFT.shiftTimesId;
    const hidden = await shiftPage(request, me, id);
    expect(hidden.status()).toBe(404);
    expect(await hidden.text()).not.toContain(FUTURE_SHIFT.shiftName);
    expect((await shiftPage(request, me, MEETING.shiftTimesId)).status()).toBe(
      200
    );
    expect((await shiftPage(request, ADMIN, id)).status()).toBe(200);

    // the page says when it opens instead of "something went wrong"
    await context.addCookies([
      {
        name: "census-session",
        value: buildSessionCookieValue(me),
        url: baseURL!,
      },
    ]);
    await page.goto(`/shifts/${id}/volunteers`);
    await expect(
      page.getByText("This shift opens on 2099-12-31 09:00 (Pacific).")
    ).toBeVisible();

    await insertVolunteerShift(me, FUTURE_SHIFT.timePositionId);
    expect((await shiftPage(request, me, id)).status()).toBe(200);
    await deleteVolunteerShift(me, FUTURE_SHIFT.timePositionId);
  });

  test("after release: visible to volunteers", async ({ request }) => {
    await setRelease("2001-01-01 09:00:00");
    const mine = await shifts(request, volunteer.shiftboardId);
    expect(
      mine.find((s) => s.id === FUTURE_SHIFT.shiftTimesId)?.embargoedUntil
    ).toBeNull();
  });

  test("only SuperAdmins add releases", async ({ request }) => {
    const data = JSON.stringify({
      embargoFrom: "2099-01-01",
      releaseAt: "2099-06-01T09:00",
    });
    expect(
      (
        await request.post("/api/shift-release", {
          headers: as(volunteer.shiftboardId),
          data,
        })
      ).status()
    ).toBe(403);
    expect(
      (
        await request.post("/api/shift-release", { headers: as(ADMIN), data })
      ).status()
    ).toBe(201);
  });

  test("closed window hides it; a shift-type window covers meetings too", async ({
    request,
  }) => {
    const db = getPool();
    await db.execute("DELETE FROM op_shift_release");
    // all on-playa shifts: open since 2001, closed in 2002
    await db.execute(
      "INSERT INTO op_shift_release (embargo_from, release_at, close_at, announced_at) VALUES (?, '2001-01-01 09:00:00', '2002-01-01 09:00:00', NOW())",
      [shiftDate]
    );
    // the meeting's own type: not open until 2099
    await db.execute(
      "INSERT INTO op_shift_release (embargo_from, shift_name_id, release_at, announced_at) VALUES (?, ?, '2099-12-31 09:00:00', NOW())",
      [shiftDate, MEETING.shiftNameId]
    );
    const mine = await shifts(request, volunteer.shiftboardId);
    expect(
      mine.find((s) => s.id === FUTURE_SHIFT.shiftTimesId)
    ).toBeUndefined();
    expect(mine.find((s) => s.id === MEETING.shiftTimesId)).toBeUndefined();
    const admins = await shifts(request, ADMIN);
    expect(admins.find((s) => s.id === FUTURE_SHIFT.shiftTimesId)).toBeTruthy();

    const pre = await request.post(
      `/api/shifts/${FUTURE_SHIFT.shiftTimesId}/volunteers/preflight`,
      {
        headers: as(volunteer.shiftboardId),
        data: JSON.stringify({
          shiftboardId: volunteer.shiftboardId,
          timePositionId: FUTURE_SHIFT.timePositionId,
        }),
      }
    );
    const { blockers } = await pre.json();
    expect(blockers.map((b: { code: string }) => b.code)).toContain(
      "publish-closed"
    );

    const post = (body: object) =>
      request.post("/api/shift-release", {
        headers: as(ADMIN),
        data: JSON.stringify(body),
      });
    expect(
      (
        await post({
          closeAt: "2099-05-01T09:00",
          embargoFrom: "2099-01-01",
          releaseAt: "2099-06-01T09:00",
        })
      ).status()
    ).toBe(400); // closes before it opens
    expect(
      (
        await post({
          closeAt: "2099-07-01T09:00",
          embargoFrom: "2099-01-01",
          releaseAt: "2099-06-01T09:00",
          shiftNameId: MEETING.shiftNameId,
        })
      ).status()
    ).toBe(201);
    const rows = await (
      await request.get("/api/shift-release", { headers: as(ADMIN) })
    ).json();
    expect(rows).toContainEqual(
      expect.objectContaining({
        closeAt: "2099-07-01 09:00:00",
        shiftName: MEETING.shiftName,
      })
    );
  });
});
