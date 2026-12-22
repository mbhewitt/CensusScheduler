import { expect, type Page, test } from "@playwright/test";
import type { RowDataPacket } from "mysql2";

import {
  ROUNDS,
  type Scene,
  sceneById,
  WORKED,
} from "../../src/lib/specialCircumstances";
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

// #967: the Special Circumstances role-play, and migration 154
const ROLE = 2000154;
const API = "/api/training/game/special";

// play the scene on screen; wrong = take one bad reply first
const playScene = async (page: Page, wrong = false) => {
  const card = page.locator("[data-scene]");
  const scene: Scene = sceneById((await card.getAttribute("data-scene"))!);
  for (const [i, beat] of scene.beats.entries()) {
    const reply = (text: string) =>
      page.getByRole("button", { exact: true, name: text });
    if (wrong && i === 0) {
      const bad = beat.options.find((o) => !o.ok)!;
      await reply(bad.text).click();
      await expect(page.getByRole("log")).toContainText(bad.why!);
      await expect(reply(bad.text)).toHaveCount(0);
    }
    await reply(beat.options.find((o) => o.ok)!.text).click();
  }
  await expect(card).toContainText(scene.cite);
  await page.getByRole("button", { exact: true, name: "Next" }).click();
  return scene.id;
};

test.describe("Special Circumstances role-play (#967)", () => {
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

  test("worked example, a slip, then every round completes", async ({
    page,
  }) => {
    test.slow();
    await page.emulateMedia({ reducedMotion: "reduce" });
    await signInAs(page, ADMIN_VOLUNTEER);

    // reachable from the training page and from its course
    for (const from of ["/training", "/training/random-sampling"]) {
      await page.goto(from);
      await expect(
        page.getByRole("link", { name: /Special Circumstances role-play/ })
      ).toHaveAttribute("href", "/training/special-circumstances");
    }
    expect(
      (
        await page.request.put(API, {
          data: JSON.stringify({ state: { done: "all" } }),
        })
      ).status()
    ).toBe(400);

    await page.goto("/training/special-circumstances");
    // the long title fits a phone without sideways scrolling
    const size = page.viewportSize()!;
    await page.setViewportSize({ height: 844, width: 390 });
    await expect(
      page.getByRole("button", { name: "What could you say?" })
    ).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth)
    ).toBeLessThanOrEqual(390);
    await page.setViewportSize(size);

    for (const o of WORKED.options) {
      await page
        .getByRole("button", {
          name: /What could you say\?|Another answer/,
        })
        .click();
      await expect(page.getByText(o.why!)).toBeVisible();
    }
    await page.getByRole("button", { name: "Start playing" }).click();

    // round 1, slipping on the first scene: it comes back and clears
    const first = ROUNDS[0];
    await expect(page.getByText(first.scenes[0].tip)).toBeVisible();
    const slipped = await playScene(page, true);
    for (let i = 1; i < first.scenes.length; i++) await playScene(page);
    expect(await playScene(page)).toBe(slipped);
    await expect(page.getByText("Worth another look:")).toBeVisible();
    await expect(page.getByText(sceneById(slipped).rule)).toBeVisible();

    for (const round of ROUNDS.slice(1)) {
      await page.getByRole("button", { name: `Next: ${round.title}` }).click();
      for (let i = 0; i < round.scenes.length; i++) await playScene(page);
      await expect(page.getByText("Every one right")).toBeVisible();
    }
    await expect(page.getByText(/recorded on your account/)).toBeVisible();

    const read = async () => (await page.request.get(API)).json();
    await expect.poll(async () => (await read()).completedAt).not.toBeNull();
    const saved = await read();
    expect(saved.state.missed).toEqual({ [slipped]: 1 });
    const [rows] = await getPool().query<RowDataPacket[]>(
      `SELECT add_role FROM op_volunteer_roles
       WHERE shiftboard_id = ? AND role_id = ?`,
      [ADMIN_VOLUNTEER.shiftboardId, ROLE]
    );
    expect(rows).toHaveLength(1);

    // the mixed round: no titles, no tips
    await page.getByRole("button", { name: "All rounds" }).click();
    await page.getByRole("button", { name: "Mixed round" }).click();
    await expect(page.getByText("Mixed round · 6 to go")).toBeVisible();
    const id = (await page.locator("[data-scene]").getAttribute("data-scene"))!;
    expect(id).toBe(slipped);
    await expect(page.getByText(sceneById(id).tip)).toHaveCount(0);
    await expect(
      page.getByRole("heading", { name: sceneById(id).title })
    ).toHaveCount(0);
  });
});
