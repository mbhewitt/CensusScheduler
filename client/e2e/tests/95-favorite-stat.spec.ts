// #968: the favorite Census stat badge. Synthetic volunteers.

import { expect, test } from "@playwright/test";

import { makeTestVolunteer, signInAs } from "../fixtures/test-data";
import {
  assignRole,
  cleanupAllTestData,
  closePool,
  insertVolunteer,
} from "../helpers/db";
import { buildSessionCookieHeader } from "../helpers/session";

const owner = makeTestVolunteer({
  shiftboardId: 9_000_950,
  playaName: "E2E Stat Fan",
  worldName: "Stat Fan",
  email: "e2e-stat-fan@test.local",
  passcode: "9500",
});
const other = makeTestVolunteer({
  shiftboardId: 9_000_951,
  playaName: "E2E Stat Other",
  worldName: "Stat Other",
  email: "e2e-stat-other@test.local",
  passcode: "9510",
});
const URL = `/api/volunteers/${owner.shiftboardId}/favorite-stat`;
const as = (shiftboardId: number) => ({
  cookie: buildSessionCookieHeader(shiftboardId),
});

test.describe("Favorite stat badge (#968)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await insertVolunteer(owner);
    await insertVolunteer(other);
    // Behavioral Standards signed, or an on-playa sign-in goes there first
    await assignRole(owner.shiftboardId, 1_000_012);
  });

  test.afterAll(async () => {
    await cleanupAllTestData();
    await closePool();
  });

  test("only its owner sets it, and only to a published stat", async ({
    request,
  }) => {
    const put = (id: number, statId: unknown) =>
      request.put(URL, { data: { statId }, headers: as(id) });

    expect((await put(owner.shiftboardId, "my own number")).status()).toBe(400);
    expect((await put(other.shiftboardId, "2019-djs")).status()).toBe(403);
    expect((await put(1, "2019-djs")).status()).toBe(403);
    expect(
      (await request.get(URL, { headers: as(other.shiftboardId) })).status()
    ).toBe(403);

    expect((await put(owner.shiftboardId, "2019-djs")).status()).toBe(200);
    // an Admin looking at the page sees the badge
    expect(await (await request.get(URL, { headers: as(1) })).json()).toEqual({
      statId: "2019-djs",
    });
    expect((await put(owner.shiftboardId, null)).status()).toBe(200);
  });

  test("picked on the info page, shown with its citation, and copied", async ({
    context,
    page,
  }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await signInAs(page, owner);
    const badge = page.getByTestId("favorite-stat");
    await expect(badge).toHaveCount(0);
    await page.getByRole("combobox", { name: "Favorite Census stat" }).click();
    await page.getByRole("option", { name: /percentage of virgins/ }).click();

    await expect(badge).toContainText(
      "In 2018, the percentage of virgins dropped to 31.7% (+/- 1.2%)."
    );
    await expect(
      badge.getByRole("link", {
        name: "2018 Black Rock City Census, Highlights",
      })
    ).toHaveAttribute("href", "/reports/archive/2018/highlights.html");
    await page.getByRole("button", { name: "Copy to my status" }).click();
    await expect(page.getByText("Copied. Paste it")).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      "In 2018, the percentage of virgins dropped to 31.7% (+/- 1.2%). (Census 2018)"
    );

    await page.reload();
    await expect(badge).toBeVisible();
  });
});
