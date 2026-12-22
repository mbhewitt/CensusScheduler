import { expect, test } from "@playwright/test";

import {
  ADMIN_VOLUNTEER,
  ROLE_SUPER_ADMIN_ID,
  makeTestVolunteer,
} from "../fixtures/test-data";
import {
  assignRole,
  cleanupAllTestData,
  closePool,
  insertVolunteer,
} from "../helpers/db";
import { buildSessionCookieHeader } from "../helpers/session";

// #580: the Staff credential and "don't nag about SAP shifts" are separate.
const volunteer = makeTestVolunteer({
  shiftboardId: 9_000_580,
  playaName: "E2E NoNag",
  worldName: "No Nag",
  email: "e2e-nonag@test.local",
  passcode: "5800",
});
const admin = () => ({
  cookie: buildSessionCookieHeader(ADMIN_VOLUNTEER.shiftboardId),
});

test.describe.serial("SAP shift exemption (#580)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await insertVolunteer(volunteer);
    await insertVolunteer(ADMIN_VOLUNTEER);
    await assignRole(ADMIN_VOLUNTEER.shiftboardId, ROLE_SUPER_ADMIN_ID);
  });

  test.afterAll(async () => {
    await cleanupAllTestData();
    await closePool();
  });

  test("exempt: not asked for shifts, still listed as needing a SAP", async ({
    request,
  }) => {
    const info = async () =>
      (
        await (
          await request.get(`/api/volunteers/${volunteer.shiftboardId}/info`, {
            headers: admin(),
          })
        ).json()
      ).sapStatus;
    const listed = async () =>
      (
        await (
          await request.get("/api/saps/people", { headers: admin() })
        ).json()
      ).people.find(
        (p: { shiftboardId: number }) =>
          p.shiftboardId === volunteer.shiftboardId
      );

    expect(await info()).toMatchObject({ bypass: false, shiftsExempt: false });
    expect(await listed()).toMatchObject({
      shiftsExempt: false,
      standing: "not_earning",
    });

    const added = await request.post("/api/exemptions", {
      data: JSON.stringify({
        reason: "test",
        requirement: "sap-shifts",
        shiftboardId: volunteer.shiftboardId,
      }),
      headers: admin(),
    });
    expect(added.ok()).toBe(true);

    // no staff bypass: they are not treated as holding a credential
    expect(await info()).toMatchObject({ bypass: false, shiftsExempt: true });
    const person = await listed();
    expect(person).toMatchObject({
      autoLabel: "Auto",
      isStaff: false,
      shiftsExempt: true,
    });
    expect(["complete", "missing"]).toContain(person.standing);
    expect(person.missingSummary).not.toContain("12 CSP");
  });
});
