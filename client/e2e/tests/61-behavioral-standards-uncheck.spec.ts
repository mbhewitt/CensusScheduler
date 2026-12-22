import { expect, test } from "@playwright/test";

import {
  cleanupAllTestData,
  closePool,
  insertVolunteer,
} from "../helpers/db";
import { provisionTabletDevice } from "../helpers/device";
import { makeTestVolunteer } from "../fixtures/test-data";

// #334: unsetting a flag-style role (add_role/remove_role, row kept) has to
// read back as unset. Behavioral Standards here; OtherSAP is in spec 18.
const VOLUNTEER = makeTestVolunteer({
  shiftboardId: 9_000_611,
  playaName: "E2E Unsign",
  worldName: "Un Sign",
  email: "e2e-unsign@test.local",
  passcode: "3340",
});

test.describe("Behavioral Standards can be unsigned (#334)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await insertVolunteer(VOLUNTEER);
  });

  test.afterAll(async () => {
    await cleanupAllTestData();
    await closePool();
  });

  test("sign, decline, sign again", async ({ page }) => {
    // API sign-in: the UI one races the unsigned volunteer's redirect
    await provisionTabletDevice(page.context());
    const signIn = async () => {
      const res = await page.request.post("/api/sign-in", {
        data: JSON.stringify({
          passcode: VOLUNTEER.passcode,
          shiftboardId: VOLUNTEER.shiftboardId,
        }),
      });
      expect(res.status()).toBe(200);
      return res.json();
    };
    await signIn();
    const signed = async (value: boolean) => {
      const res = await page.request.post("/api/roles/behavioral-standards", {
        data: JSON.stringify({
          isBehavioralStandardsSigned: value,
          shiftboardId: VOLUNTEER.shiftboardId,
        }),
      });
      expect(res.status()).toBe(201);
      const info = await (
        await page.request.get(
          `/api/volunteers/${VOLUNTEER.shiftboardId}/info`
        )
      ).json();
      return info.behavioralStandardsSigned;
    };

    expect(await signed(true)).toBe(true);
    expect(await signed(false)).toBe(false);
    expect(await signed(true)).toBe(true);

    // and a fresh sign-in doesn't carry a declined agreement
    expect(await signed(false)).toBe(false);
    const account = await signIn();
    expect(account.roleList.map((r: { id: number }) => r.id)).not.toContain(
      1_000_012
    );
  });
});
