import { expect, type Page, test } from "@playwright/test";
import type { RowDataPacket } from "mysql2";

import { PARTS, TOUR, type TourItem } from "../../src/lib/databeastTour";
import {
  ADMIN_VOLUNTEER,
  ROLE_BEHAVIORAL_STANDARDS_ID,
  signInAs,
} from "../fixtures/test-data";
import {
  assignRole,
  cleanupAllTestData,
  closePool,
  getPool,
  insertVolunteer,
} from "../helpers/db";

// #959: the DataBeast walk-through. A miss comes back; getting everything
// right records completion by granting its role (migration 249)
const ROLE = 2000249;
const API = "/api/training/game/databeast-tour";

const button = (page: Page, name: string) =>
  page.getByRole("button", { exact: true, name });

const answer = async (page: Page, item: TourItem, right: boolean) => {
  if (item.kind === "look") {
    await expect(button(page, "Next")).toBeDisabled();
    for (const p of PARTS) {
      await page.locator(`[data-part="${p.part}"]`).click();
      await expect(page.getByText(p.text)).toBeVisible();
    }
    return;
  }
  await expect(page.getByRole("heading", { name: item.ask })).toBeVisible();
  if (item.kind === "pick") {
    await button(page, item.choices.find((c) => Boolean(c.ok) === right)!.text)
      .first()
      .click();
  } else {
    const part = right
      ? item.answer
      : item.options.find((o) => o !== item.answer)!;
    // answer on the drawing itself
    await page.locator(`[data-part="${part}"]`).click();
  }
  await expect(
    page.getByText(right ? "Right" : "Not that one", { exact: true })
  ).toBeVisible();
};

test.describe("the DataBeast walk-through (#959)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await insertVolunteer(ADMIN_VOLUNTEER);
    // signed BSA, so the app doesn't send them to sign it first
    await assignRole(
      ADMIN_VOLUNTEER.shiftboardId,
      ROLE_BEHAVIORAL_STANDARDS_ID
    );
  });
  test.afterAll(async () => {
    await cleanupAllTestData();
    await closePool();
  });

  const roleRows = async () =>
    (
      await getPool().query<RowDataPacket[]>(
        `SELECT add_role, remove_role FROM op_volunteer_roles
         WHERE shiftboard_id = ? AND role_id = ?`,
        [ADMIN_VOLUNTEER.shiftboardId, ROLE]
      )
    )[0];

  test("the server checks what is saved", async ({ page }) => {
    expect((await page.request.get(API)).status()).toBe(401);
    await signInAs(page, ADMIN_VOLUNTEER);
    const bad = await page.request.put(API, {
      data: JSON.stringify({ state: { done: "everything" } }),
    });
    expect(bad.status()).toBe(400);
    await page.request.put(API, {
      data: JSON.stringify({ state: { done: ["made-up"] } }),
    });
    expect((await (await page.request.get(API)).json()).state).toEqual({
      done: [],
    });
    expect(await roleRows()).toHaveLength(0);
  });

  test("play through with one miss to completion", async ({ page }) => {
    await signInAs(page, ADMIN_VOLUNTEER);
    await page.goto("/training/databeast-tour");
    await button(page, "Start").click();

    const missed = TOUR[1];
    for (const item of TOUR) {
      await answer(page, item, item !== missed);
      await button(page, "Next").click();
    }
    await answer(page, missed, true);
    await button(page, "Next").click();

    await expect(
      page.getByText("You know your way around the DataBeast")
    ).toBeVisible();
    await expect(page.getByText(missed.topic)).toBeVisible();
    await expect
      .poll(async () => (await roleRows()).length)
      .toBeGreaterThan(0);
    expect((await roleRows())[0]).toMatchObject({
      add_role: 1,
      remove_role: 0,
    });
    expect((await (await page.request.get(API)).json()).completedAt).toMatch(
      /^\d{4}-/
    );
  });

  test("linked from Training and both courses", async ({ page }) => {
    await signInAs(page, ADMIN_VOLUNTEER);
    for (const path of [
      "/training",
      "/training/databeast",
      "/training/random-sampling",
    ]) {
      await page.goto(path);
      await expect(
        page.getByRole("link", { name: /DataBeast walk-through/ })
      ).toBeVisible();
    }
  });
});
