import { APIRequestContext, expect, test } from "@playwright/test";
import type { RowDataPacket } from "mysql2";

import {
  cleanupAllTestData,
  closePool,
  getPool,
  insertFullShift,
  insertVolunteer,
} from "../helpers/db";
import { FUTURE_SHIFT, makeTestVolunteer } from "../fixtures/test-data";
import { buildSessionCookieHeader } from "../helpers/session";

// #391: added and removed again before the "added" email left the queue, so
// neither email goes out. Once it has gone out, the removal email does too.
const volunteer = makeTestVolunteer({
  shiftboardId: 9_000_791,
  playaName: "E2E Churn",
  worldName: "Churn Tester",
  email: "e2e-churn@test.local",
  passcode: "7979",
});
const path = `/api/shifts/${FUTURE_SHIFT.shiftTimesId}/volunteers`;
const change = (request: APIRequestContext, method: "DELETE" | "POST") =>
  request.fetch(path, {
    data: JSON.stringify({
      shiftboardId: volunteer.shiftboardId,
      timePositionId: FUTURE_SHIFT.timePositionId,
    }),
    headers: { cookie: buildSessionCookieHeader(1) },
    method,
  });
const queue = async () => {
  const [rows] = await getPool().query<RowDataPacket[]>(
    "SELECT category, state, sent_at FROM op_email_queue WHERE `to` = ? ORDER BY id",
    [volunteer.email]
  );
  return rows.map((r) => `${r.category} ${r.state}${r.sent_at ? " (out)" : ""}`);
};
// the worker is running: hold new rows back so it does not pick them up
const hold = () =>
  getPool().execute(
    "UPDATE op_email_queue SET next_attempt_at = NOW() + INTERVAL 1 DAY WHERE `to` = ? AND state = 'queued'",
    [volunteer.email]
  );
const add = async (request: APIRequestContext) => {
  expect((await change(request, "POST")).status()).toBe(201);
  await expect
    .poll(async () => (await queue()).at(-1))
    .toBe("assignment queued");
  await hold();
};
const remove = async (request: APIRequestContext) => {
  expect((await change(request, "DELETE")).ok()).toBe(true);
};
const clearQueue = () =>
  getPool().execute("DELETE FROM op_email_queue WHERE `to` = ?", [
    volunteer.email,
  ]);

test.describe("add then remove before the email is sent (#391)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await clearQueue();
    await insertFullShift(FUTURE_SHIFT);
    await insertVolunteer(volunteer);
  });

  test.afterAll(async () => {
    await clearQueue();
    await cleanupAllTestData();
    await closePool();
  });

  test("an unsent add and its removal cancel out; a sent one does not", async ({
    request,
  }) => {
    await add(request);
    await remove(request);
    await expect.poll(queue).toEqual(["assignment sent"]);

    // this one goes out, so the removal has to as well
    await add(request);
    await getPool().execute(
      "UPDATE op_email_queue SET state = 'sent', sent_at = NOW() WHERE `to` = ? AND state = 'queued'",
      [volunteer.email]
    );
    await remove(request);
    await expect
      .poll(queue)
      .toEqual(["assignment sent", "assignment sent (out)", "removal queued"]);
    await hold();

    // a second round cancels out without swallowing the waiting removal
    await add(request);
    await remove(request);
    await expect
      .poll(queue)
      .toEqual([
        "assignment sent",
        "assignment sent (out)",
        "removal queued",
        "assignment sent",
      ]);
  });
});
