import { expect, test } from "@playwright/test";

import { makeTestVolunteer } from "../fixtures/test-data";
import {
  cleanupAllTestData,
  closePool,
  insertVolunteer,
} from "../helpers/db";
import { buildDeviceCookieValue, DEVICE_COOKIE_NAME } from "../helpers/device";

// #573: a request value must reach SQL as a value, never as SQL, and must be
// compared as the type the column holds.
const volunteer = makeTestVolunteer({
  passcode: "5501",
  shiftboardId: 9_055_001,
});
const volunteerText = makeTestVolunteer({
  passcode: "abcd",
  shiftboardId: 9_055_002,
});

test.describe("request values in queries (#573)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await insertVolunteer(volunteer);
    await insertVolunteer(volunteerText);
  });

  test.afterAll(async () => {
    await cleanupAllTestData();
    await closePool();
  });

  test("only the passcode itself signs in", async ({ request }) => {
    const signIn = (passcode: unknown, shiftboardId: unknown) =>
      request.post("/api/sign-in", {
        data: JSON.stringify({ passcode, shiftboardId }),
        headers: {
          cookie: `${DEVICE_COOKIE_NAME}=${buildDeviceCookieValue()}`,
        },
      });
    const { shiftboardId: id } = volunteer;
    const { shiftboardId: idText } = volunteerText;

    for (const [passcode, shiftboardId] of [
      [{ passcode: 1 }, id],
      [volunteer.passcode, { shiftboard_id: 1 }],
      [0, idText],
      [false, idText],
      [null, id],
      ["5502", id],
    ]) {
      expect(
        (await signIn(passcode, shiftboardId)).status(),
        JSON.stringify([passcode, shiftboardId])
      ).toBe(404);
    }

    expect((await signIn(volunteer.passcode, id)).status()).toBe(200);
    expect((await signIn(volunteerText.passcode, idText)).status()).toBe(200);
  });
});
