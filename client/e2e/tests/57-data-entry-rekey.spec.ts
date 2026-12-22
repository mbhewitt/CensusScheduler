import { expect, test } from "@playwright/test";

import {
  ADMIN_VOLUNTEER,
  ROLE_BEHAVIORAL_STANDARDS_ID,
  ROLE_SUPER_ADMIN_ID,
  SHIFT_VOLUNTEER,
} from "../fixtures/test-data";
import {
  assignRole,
  cleanupAllTestData,
  closePool,
  getPool,
  insertVolunteer,
} from "../helpers/db";
import { buildDeviceCookieValue, DEVICE_COOKIE_NAME } from "../helpers/device";
import { buildSessionCookieHeader } from "../helpers/session";

// #1061 item 6: a blind re-key that is started and left must not take the
// envelope out of the queue for good.
const ROLE_DATA_ENTRY_ID = 25312;
const laptop = buildDeviceCookieValue("e2e-laptop-57", undefined, "data-entry");
const as = (id: number) => ({
  cookie: `${buildSessionCookieHeader(id)}; ${DEVICE_COOKIE_NAME}=${laptop}`,
});
const keyer = SHIFT_VOLUNTEER.shiftboardId;
const rekeyer = ADMIN_VOLUNTEER.shiftboardId;
const year = 2026;
const answers = {
  clicker: "123",
  pnum: "1",
  pden: "5",
  q1: "34",
  q2: "2",
  q3: "3",
  q4: "1",
  q5: "1",
  q6: "1",
  q7: "4",
  q8: ".",
  q9: "1",
  q10: "1",
};

const wipe = async () => {
  await getPool().execute("DELETE FROM op_entry_form");
  await getPool().execute("DELETE FROM op_entry_envelope");
};
// as if nothing had happened in this envelope for two hours
const goStale = async (envelopeId: number) => {
  for (const table of ["op_entry_envelope", "op_entry_form"])
    await getPool().execute(
      `UPDATE ${table} SET keyed_at = keyed_at - INTERVAL 2 HOUR WHERE envelope_id = ?`,
      [envelopeId]
    );
};

test.describe("Blind re-key (#1061)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await wipe();
    for (const v of [SHIFT_VOLUNTEER, ADMIN_VOLUNTEER])
      await insertVolunteer(v);
    await assignRole(keyer, ROLE_DATA_ENTRY_ID);
    await assignRole(keyer, ROLE_BEHAVIORAL_STANDARDS_ID);
    await assignRole(rekeyer, ROLE_SUPER_ADMIN_ID);
  });
  test.afterAll(async () => {
    await wipe();
    await cleanupAllTestData();
    await closePool();
  });

  test("an abandoned second keying frees the envelope", async ({ request }) => {
    const start = (who: number, data: object) =>
      request.post("/api/data-entry", {
        data: JSON.stringify({ year, ...data }),
        headers: as(who),
      });
    const key = async (who: number, envelopeId: number, seq: number) =>
      expect(
        (
          await request.post("/api/data-entry/forms", {
            data: JSON.stringify({ answers, envelopeId, seq }),
            headers: as(who),
          })
        ).status()
      ).toBe(201);
    const rekey = () => start(rekeyer, { rekey: true });

    const original = await (
      await start(keyer, { site: "Gate", shiftDate: "2026-08-31" })
    ).json();
    await key(keyer, original.envelopeId, 1);
    await key(keyer, original.envelopeId, 2);

    // started just now: nobody else is handed the same paper
    const first = await (await rekey()).json();
    expect(first.rekeyOf).toBe(original.envelopeId);
    expect((await rekey()).status()).toBe(404);

    // left with nothing keyed: offered again
    await goStale(first.envelopeId);
    const second = await rekey();
    expect(second.status()).toBe(201);
    const secondId = (await second.json()).envelopeId;

    // left half done: offered again
    await key(rekeyer, secondId, 1);
    expect((await rekey()).status()).toBe(404);
    await goStale(secondId);
    const third = await rekey();
    expect(third.status()).toBe(201);
    const thirdId = (await third.json()).envelopeId;

    // keyed to the end: done, however long ago
    await key(rekeyer, thirdId, 1);
    await key(rekeyer, thirdId, 2);
    await goStale(thirdId);
    expect((await rekey()).status()).toBe(404);
  });
});
