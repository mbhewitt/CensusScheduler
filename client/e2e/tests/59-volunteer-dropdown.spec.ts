import { expect, test } from "@playwright/test";

import {
  makeTestVolunteer,
  ROLE_ADMIN_ID,
  ROLE_BEHAVIORAL_STANDARDS_ID,
} from "../fixtures/test-data";
import {
  assignRole,
  cleanupAllTestData,
  closePool,
  insertVolunteer,
} from "../helpers/db";
import {
  buildDeviceCookieValue,
  DEVICE_COOKIE_NAME,
  provisionTabletDevice,
} from "../helpers/device";
import { buildSessionCookieHeader } from "../helpers/session";

// The volunteer dropdown answers provisioned devices and signed-in users.
// Passcode sign-in through it is covered by 02-sign-in.
const listed = makeTestVolunteer({
  playaName: "E2E Dropdown",
  shiftboardId: 9_059_001,
});

const admin = makeTestVolunteer({ shiftboardId: 9_059_002 });

interface IRow {
  playaName: string;
  roleList: { id: number }[];
  shiftboardId: number;
  worldName: string;
}

test.describe("volunteer dropdown", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await insertVolunteer(listed);
    await assignRole(listed.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
    await insertVolunteer(admin);
    await assignRole(admin.shiftboardId, ROLE_ADMIN_ID);
  });

  test.afterAll(async () => {
    await cleanupAllTestData();
    await closePool();
  });

  test("a signed-out, unprovisioned caller gets no names", async ({
    request,
  }) => {
    for (const cookie of ["", `${DEVICE_COOKIE_NAME}=forged.value`]) {
      for (const query of ["", "?filter=core"]) {
        const res = await request.get(`/api/volunteers/dropdown${query}`, {
          headers: { cookie },
        });
        expect(res.status()).toBe(401);
        expect(await res.text()).not.toContain("E2E Dropdown");
      }
    }
  });

  test("a provisioned device gets names without roles; an Admin gets roles", async ({
    request,
  }) => {
    const row = async (cookie: string) => {
      const res = await request.get("/api/volunteers/dropdown", {
        headers: { cookie },
      });
      expect(res.status()).toBe(200);
      return ((await res.json()) as IRow[]).find(
        (v) => v.shiftboardId === listed.shiftboardId
      )!;
    };

    const onTablet = await row(
      `${DEVICE_COOKIE_NAME}=${buildDeviceCookieValue()}`
    );
    expect(onTablet.playaName).toBe("E2E Dropdown");
    expect(onTablet.roleList).toEqual([]);

    const signedIn = await row(buildSessionCookieHeader(admin.shiftboardId));
    expect(signedIn.roleList.map(({ id }) => id)).toEqual([
      ROLE_BEHAVIORAL_STANDARDS_ID,
    ]);
  });

  test("the sign-in page asks for the list only on a provisioned device", async ({
    context,
    page,
  }) => {
    let asked = 0;
    page.on("request", (r) => {
      if (r.url().includes("/api/volunteers/dropdown")) asked += 1;
    });

    await page.goto("/sign-in", { waitUntil: "networkidle" });
    await expect(
      page.getByRole("link", { name: /Sign in to Census/i })
    ).toBeVisible();
    expect(asked).toBe(0);

    await provisionTabletDevice(context);
    await page.reload({ waitUntil: "networkidle" });
    await expect(
      page.getByRole("combobox", { name: "Volunteer" })
    ).toBeVisible();
    expect(asked).toBeGreaterThan(0);
  });
});
