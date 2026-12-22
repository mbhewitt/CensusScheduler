import { type APIRequestContext, expect, test } from "@playwright/test";

import { FUTURE_SHIFT, makeTestVolunteer } from "../fixtures/test-data";
import {
  cleanupAllTestData,
  closePool,
  getPool,
  insertFullShift,
  insertVolunteer,
} from "../helpers/db";
import { buildSessionCookieHeader } from "../helpers/session";

// #1057 item 9: a publishing window belongs to one event (burn year).
// fixed far-off dates: the burn years must not depend on today's
const SHIFT = {
  ...FUTURE_SHIFT,
  startTime: "2031-08-27 10:00",
  endTime: "2031-08-27 14:00",
};
const volunteer = makeTestVolunteer({
  shiftboardId: 9_000_780,
  playaName: "E2E WindowViewer",
  worldName: "Window Viewer",
  email: "e2e-window-viewer@test.local",
  passcode: "5050",
});

const visible = async (request: APIRequestContext) => {
  const shifts = (await (
    await request.get("/api/shifts?filter=all", {
      headers: {
        cookie: buildSessionCookieHeader(volunteer.shiftboardId),
      },
    })
  ).json()) as { id: number }[];
  return shifts.some((s) => s.id === SHIFT.shiftTimesId);
};
// opened in 2001; `closed` says whether it has closed again or never opens
const onlyWindow = async (datedFrom: string, state: "closed" | "unopened") => {
  await getPool().execute("DELETE FROM op_shift_release");
  await getPool().execute(
    "INSERT INTO op_shift_release (embargo_from, release_at, close_at, announced_at) VALUES (?, ?, ?, NOW())",
    state === "closed"
      ? [datedFrom, "2001-01-01 09:00:00", "2002-01-01 09:00:00"]
      : [datedFrom, "2099-01-01 09:00:00", null]
  );
};

test.describe("publishing windows end with their event (#1057)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await insertFullShift(SHIFT);
    await insertVolunteer(volunteer);
  });
  test.afterAll(async () => {
    await getPool().execute("DELETE FROM op_shift_release");
    await cleanupAllTestData();
    await closePool();
  });

  test("an earlier event's window leaves this one's shifts alone", async ({
    request,
  }) => {
    for (const state of ["closed", "unopened"] as const) {
      await onlyWindow("2030-08-20", state);
      expect(await visible(request), state).toBe(true);
    }
  });

  test("a window of the same event still applies, across New Year", async ({
    request,
  }) => {
    for (const state of ["closed", "unopened"] as const) {
      await onlyWindow("2030-10-01", state);
      expect(await visible(request), state).toBe(false);
    }
  });
});
