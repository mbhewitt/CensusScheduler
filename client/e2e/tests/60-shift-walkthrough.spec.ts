import { expect, type Page, test } from "@playwright/test";
import type { RowDataPacket } from "mysql2";

import { PRACTICE_GAMES } from "../../src/lib/practiceGames";
import { newWalk, type Stop, STOPS } from "../../src/lib/shiftWalk";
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

// #969: the whole-shift walk-through, and migration 162
const ROLE = 2000162;
const API = "/api/training/game/shift";
const URL = "/training/shift-walkthrough";

const button = (page: Page, name: string) =>
  page.getByRole("button", { exact: true, name });
const at = (page: Page, stop: Stop) =>
  expect(
    page.getByRole("heading", { exact: true, name: stop.title })
  ).toBeVisible();
const rightText = (stop: Stop) => stop.options.find((o) => !o.why)!.text;

// a stop's games are linked once released, and named if not
const games = async (page: Page, stop: Stop) => {
  for (const g of stop.games ?? []) {
    if (PRACTICE_GAMES.some((p) => p.href === g.href))
      await expect(
        page.getByRole("link", { name: `Play the ${g.name} game` })
      ).toHaveAttribute("href", g.href);
    else
      await expect(
        page.getByText(`${g.name} practice game, which is not open yet`)
      ).toBeVisible();
  }
};

test.describe("Whole-shift walk-through (#969)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await insertVolunteer(ADMIN_VOLUNTEER);
    await assignRole(
      ADMIN_VOLUNTEER.shiftboardId,
      ROLE_BEHAVIORAL_STANDARDS_ID
    );
  });
  test.afterAll(async () => {
    await cleanupAllTestData();
    await closePool();
  });

  test("a miss comes round again; every stop right completes", async ({
    page,
  }) => {
    test.slow();
    await signInAs(page, ADMIN_VOLUNTEER);
    for (const from of ["/training", "/training/random-sampling"]) {
      await page.goto(from);
      await expect(
        page.getByRole("link", { name: /Walk through a sampling shift/ })
      ).toHaveAttribute("href", URL);
    }
    const bad = await page.request.put(API, {
      data: JSON.stringify({ state: { ...newWalk(), queue: ["nowhere"] } }),
    });
    expect(bad.status()).toBe(400);

    await page.goto(URL);
    const [first] = STOPS;
    await at(page, first);
    // wrong path: the reason shows and you stay at the stop
    const miss = first.options.find((o) => o.why)!;
    await button(page, miss.text).click();
    await expect(page.getByRole("alert").first()).toContainText(miss.why!);
    await expect(button(page, "Next stop")).toHaveCount(0);
    await button(page, rightText(first)).click();
    await button(page, "Next stop").click();

    for (const stop of STOPS.slice(1)) {
      await at(page, stop);
      await button(page, rightText(stop)).click();
      await games(page, stop);
      if (stop.id === "sample") {
        // out to the game and back: the walk has kept its place
        await page
          .getByRole("link", { name: "Play the sampling game" })
          .click();
        await expect(page).toHaveURL(/\/training\/sampling-game$/);
        await page.goto(URL);
      } else {
        await button(page, "Next stop").click();
      }
    }

    // the missed stop, once more
    await at(page, first);
    await expect(page.getByText(/a stop you missed/)).toBeVisible();
    await button(page, rightText(first)).click();
    await button(page, "Finish").click();
    await expect(page.getByText(/recorded on your account/)).toBeVisible();
    await expect(page.getByText("Worth another look:")).toBeVisible();

    const [rows] = await getPool().query<RowDataPacket[]>(
      `SELECT add_role FROM op_volunteer_roles
       WHERE shiftboard_id = ? AND role_id = ?`,
      [ADMIN_VOLUNTEER.shiftboardId, ROLE]
    );
    expect(rows).toHaveLength(1);

    await button(page, "Walk it again").click();
    await at(page, first);
  });
});
