// #847: curators confirm what the importer proposed for the old photo archive.
// Synthetic rows and ids.

import { expect, test } from "@playwright/test";

import { makeTestVolunteer, signInAs } from "../fixtures/test-data";
import {
  assignRole,
  cleanupAllTestData,
  closePool,
  getPool,
  insertVolunteer,
} from "../helpers/db";
import { buildSessionCookieHeader } from "../helpers/session";

const ROLE_CONTENT_EDITOR_ID = 2000047;
const curator = makeTestVolunteer({
  shiftboardId: 9_000_960,
  playaName: "E2E Archivist",
  worldName: "Archivist",
  email: "e2e-archivist@test.local",
  passcode: "9600",
});
const shooter = makeTestVolunteer({
  shiftboardId: 9_000_961,
  playaName: "E2E Shooter",
  worldName: "Shooter",
  email: "e2e-shooter@test.local",
  passcode: "9610",
});
const as = (shiftboardId: number) => ({
  cookie: buildSessionCookieHeader(shiftboardId),
});
const URL = "/api/photos/archive";
const FOLDER = "2018/E2E Art Tour";

const cleanup = () =>
  getPool().query(
    "DELETE FROM op_photo_archive WHERE drive_id LIKE 'e2e-synthetic-%'"
  );
const rows = async () => {
  const [found] = await getPool().query(
    `SELECT drive_id, status, year, category, credit_shiftboard_id AS credit,
      changed_by FROM op_photo_archive
    WHERE drive_id LIKE 'e2e-synthetic-%' ORDER BY drive_id`
  );
  return found as Record<string, unknown>[];
};

test.describe("Photo archive (#847)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await cleanup();
    for (const v of [curator, shooter]) {
      await insertVolunteer(v);
      await assignRole(v.shiftboardId, 1_000_012);
    }
    await assignRole(curator.shiftboardId, ROLE_CONTENT_EDITOR_ID);
    for (const n of [1, 2, 3])
      await getPool().query(
        `INSERT INTO op_photo_archive
          (drive_id, file_name, folder_path, file_date, year, category)
        VALUES (?, ?, ?, '2018-09-01', 2018, 'E2E Art Tour')`,
        [`e2e-synthetic-${n}`, `e2e-${n}.jpg`, FOLDER]
      );
  });

  test.afterAll(async () => {
    await cleanup();
    await cleanupAllTestData();
    await closePool();
  });

  test("curators only, and nothing is confirmed without a year", async ({
    request,
  }) => {
    const list = (who: number) => request.get(URL, { headers: as(who) });
    expect((await list(shooter.shiftboardId)).status()).toBe(403);
    expect((await list(curator.shiftboardId)).status()).toBe(200);

    const put = (data: object, who = curator.shiftboardId) =>
      request.put(URL, {
        data: { folder: FOLDER, status: "confirmed", ...data },
        headers: as(who),
      });
    expect((await put({ year: 2018 }, shooter.shiftboardId)).status()).toBe(
      403
    );
    expect((await put({ year: null })).status()).toBe(400);
    expect((await put({ year: 1900 })).status()).toBe(400);
    expect(
      (await put({ creditShiftboardId: 9_000_999, year: 2018 })).status()
    ).toBe(400);
    expect((await rows()).map((r) => r.status)).toEqual([
      "proposed",
      "proposed",
      "proposed",
    ]);
  });

  test("one file apart, then the rest of the folder together", async ({
    page,
  }) => {
    await signInAs(page, curator);
    await page.goto("/photos");
    await page.getByRole("tab", { name: "Curate" }).click();
    await page.getByRole("link", { name: "Old photo archive" }).click();
    await page.getByRole("button", { name: new RegExp(FOLDER) }).click();
    await expect(
      page.getByRole("link", { name: "Open in Drive" }).first()
    ).toHaveAttribute("href", /e2e-synthetic-1\/view$/);

    await page.getByRole("checkbox", { name: "e2e-2.jpg" }).check();
    await page.getByRole("button", { name: "Skip 1 chosen" }).click();
    await expect(page.getByText("Skipped 1", { exact: true })).toBeVisible();

    await page.getByRole("combobox", { name: "Photographer" }).click();
    await page.getByRole("option", { name: 'E2E Shooter "Shooter"' }).click();
    await page.getByLabel("Category").fill("Art");
    // the skipped one is left alone
    await page.getByRole("button", { name: "Confirm 2" }).click();
    await expect(page.getByText("Confirmed 2", { exact: true })).toBeVisible();
    await expect(page.getByText("3 pictures: 0 to check")).toBeVisible();

    const done = {
      category: "Art",
      changed_by: curator.shiftboardId,
      credit: shooter.shiftboardId,
      status: "confirmed",
      year: 2018,
    };
    expect(await rows()).toMatchObject([
      { drive_id: "e2e-synthetic-1", ...done },
      {
        category: "E2E Art Tour",
        credit: null,
        drive_id: "e2e-synthetic-2",
        status: "skipped",
      },
      { drive_id: "e2e-synthetic-3", ...done },
    ]);
  });
});
