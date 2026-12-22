import { expect, test } from "@playwright/test";

import { makeTestVolunteer } from "../fixtures/test-data";
import {
  cleanupAllTestData,
  closePool,
  insertVolunteer,
} from "../helpers/db";
import { buildSessionCookieValue } from "../helpers/session";

// #467: sliding sessions are an off-playa thing and this build is on-playa,
// so here: the refused cases, and that on-playa never renews. The off-playa
// side is tests/unit/session.test.ts.
const volunteer = makeTestVolunteer({
  passcode: "5601",
  shiftboardId: 9_056_002,
});

test.describe("session lifetime (#467)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await insertVolunteer(volunteer);
  });

  test.afterAll(async () => {
    await cleanupAllTestData();
    await closePool();
  });

  test("a sliding token needs its second cookie, and on-playa never renews it", async ({
    request,
  }) => {
    const token = buildSessionCookieValue(
      volunteer.shiftboardId,
      Date.now() + 60_000,
      "sid-one"
    );
    const probe = (cookie: string) =>
      request.get("/api/auth/session", { headers: { cookie } });

    expect((await probe(`census-session=${token}`)).status()).toBe(401);
    expect(
      (
        await probe(`census-session=${token}; census-session-id=sid-two`)
      ).status()
    ).toBe(401);

    const ok = await probe(
      `census-session=${token}; census-session-id=sid-one`
    );
    expect(ok.status()).toBe(200);
    expect((await ok.json()).sliding).toBe(false);
    expect(ok.headers()["set-cookie"]).toBeUndefined();
  });

  test("sign-out clears both cookies", async ({ request }) => {
    const res = await request.post("/api/auth/sign-out");
    const cleared = res
      .headersArray()
      .filter((h) => h.name.toLowerCase() === "set-cookie")
      .map((h) => h.value);
    expect(cleared).toHaveLength(2);
    expect(cleared[0]).toMatch(/^census-session=;.*Max-Age=0/);
    expect(cleared[1]).toMatch(/^census-session-id=;.*Max-Age=0/);
  });
});
