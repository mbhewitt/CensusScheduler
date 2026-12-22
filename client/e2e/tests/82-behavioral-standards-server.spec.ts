import { APIRequestContext, expect, test } from "@playwright/test";

import {
  cleanupAllTestData,
  closePool,
  insertFullShift,
  insertVolunteer,
} from "../helpers/db";
import { FUTURE_SHIFT, makeTestVolunteer } from "../fixtures/test-data";
import { buildSessionCookieHeader } from "../helpers/session";

// #647: the API refuses what the page would not let an unsigned volunteer do.
// CI runs the on-playa build.
const VOLUNTEER = makeTestVolunteer({
  shiftboardId: 9_000_821,
  playaName: "E2E Unsigned",
  worldName: "Unsigned Tester",
  email: "e2e-unsigned-api@test.local",
  passcode: "8282",
});
const headers = () => ({
  cookie: buildSessionCookieHeader(VOLUNTEER.shiftboardId),
});
const addShift = (request: APIRequestContext) =>
  request.post(`/api/shifts/${FUTURE_SHIFT.shiftTimesId}/volunteers`, {
    data: JSON.stringify({
      shiftboardId: VOLUNTEER.shiftboardId,
      timePositionId: FUTURE_SHIFT.timePositionId,
    }),
    headers: headers(),
  });

test.describe("Behavioral Standards on the server (#647)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await insertVolunteer(VOLUNTEER);
    await insertFullShift(FUTURE_SHIFT);
  });

  test.afterAll(async () => {
    await cleanupAllTestData();
    await closePool();
  });

  test("unsigned: reads work, writes wait for the signature", async ({
    request,
  }) => {
    const mine = `/api/volunteers/${VOLUNTEER.shiftboardId}/shifts`;
    expect((await request.get(mine, { headers: headers() })).status()).toBe(200);

    // the route with its own session read, and one behind withAuth
    expect((await addShift(request)).status()).toBe(403);
    const viaAuth = await request.delete(mine, {
      data: JSON.stringify({
        shiftboardId: VOLUNTEER.shiftboardId,
        timePositionId: FUTURE_SHIFT.timePositionId,
      }),
      headers: headers(),
    });
    expect(viaAuth.status()).toBe(403);

    const sign = await request.post("/api/roles/behavioral-standards", {
      data: JSON.stringify({
        isBehavioralStandardsSigned: true,
        shiftboardId: VOLUNTEER.shiftboardId,
      }),
      headers: headers(),
    });
    expect(sign.status()).toBe(201);
    expect((await addShift(request)).status()).toBe(201);
  });
});
