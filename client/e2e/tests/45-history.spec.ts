import { expect, test } from "@playwright/test";

import {
  cleanupAllTestData,
  closePool,
  getPool,
  insertFullShift,
  insertVolunteer,
  insertVolunteerShift,
} from "../helpers/db";
import { buildDeviceCookieValue, DEVICE_COOKIE_NAME } from "../helpers/device";
import { buildSessionCookieHeader } from "../helpers/session";
import { CURRENT_SHIFT, SHIFT_VOLUNTEER } from "../fixtures/test-data";

// Roadmap item 9b: a tablet check-in records the tablet on the version, and
// a revert saves the old values as a new version (history is never rewound).
const ADMIN = 1; // builtin SuperAdmin
const headers = { cookie: buildSessionCookieHeader(ADMIN) };
const versions = async (
  request: import("@playwright/test").APIRequestContext
) =>
  (
    await request.get(
      `/api/history?table=op_volunteer_shifts&key=${SHIFT_VOLUNTEER.shiftboardId}`,
      { headers }
    )
  ).json();

test.describe("change history (item 9b)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await insertVolunteer(SHIFT_VOLUNTEER);
    await insertFullShift(CURRENT_SHIFT);
    await insertVolunteerShift(
      SHIFT_VOLUNTEER.shiftboardId,
      CURRENT_SHIFT.timePositionId
    );
  });
  test.afterAll(async () => {
    await cleanupAllTestData();
    await closePool();
  });

  test("tablet check-in is stamped; revert is a new version", async ({
    playwright,
    request,
  }) => {
    const tablet = await playwright.request.newContext({
      baseURL: "http://localhost:3000",
      extraHTTPHeaders: {
        // an admin at a tablet (the guest window is ±30 min of the start)
        cookie: `${headers.cookie}; ${DEVICE_COOKIE_NAME}=${buildDeviceCookieValue("e2e-tab-7")}`,
      },
    });
    const res = await tablet.patch(
      `/api/shifts/${CURRENT_SHIFT.shiftTimesId}/volunteers`,
      {
        data: JSON.stringify({
          isCheckedIn: true,
          shiftboardId: SHIFT_VOLUNTEER.shiftboardId,
          timePositionId: CURRENT_SHIFT.timePositionId,
          updateType: "updateTypeCheckIn",
        }),
      }
    );
    expect(res.status(), await res.text()).toBe(200);

    const [checkIn] = await versions(request);
    expect(checkIn).toMatchObject({ device: "e2e-tab-7" });
    expect(checkIn.changes).toContainEqual({
      after: "1",
      before: "0",
      col: "checked_in",
    });

    // revert the check-in: back to the version before it
    const prior = await versions(request);
    const before = prior[1];
    const revert = await request.post("/api/history", {
      data: JSON.stringify({
        at: before.at,
        key: before.key,
        table: "op_volunteer_shifts",
      }),
      headers,
    });
    expect(revert.status()).toBe(200);
    const [rows] = await getPool().query(
      "SELECT checked_in, changed_by, changed_device FROM op_volunteer_shifts WHERE shiftboard_id = ? AND time_position_id = ?",
      [SHIFT_VOLUNTEER.shiftboardId, CURRENT_SHIFT.timePositionId]
    );
    expect(rows).toEqual([
      { changed_by: ADMIN, changed_device: null, checked_in: 0 },
    ]);
    const after = await versions(request);
    // nothing rewound: the revert is one more version on top
    expect(after.length).toBe(prior.length + 1);
    expect(after[0].by).not.toBe("system");
  });
});
