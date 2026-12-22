import { expect, type Page, test } from "@playwright/test";
import type { RowDataPacket } from "mysql2";

import { TASK_IDS, TASKS } from "../../src/lib/endOfShift";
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

// #959: the end of shift practice game. A miss comes back; getting everything right records
// completion by granting its role (migration 159)
const ROLE = 2000159;
const API = "/api/training/game/end-of-shift";

// zero the clicker: the wrong thing to do
const miss = async (page: Page) => {
  await page
    .getByRole("button", { name: "Zero it, ready for the next team" })
    .click();
  await expect(page.getByText("Not that one")).toBeVisible();
};

// `slip` taps the last one first: told at once, and the task comes back
const solve = async (page: Page, id: string, slip = false) => {
  const task = TASKS.find((t) => t.id === id)!;
  await expect(page.getByRole("heading", { name: task.ask })).toBeVisible();
  if (task.kind === "pick") {
    await page
      .getByRole("button", { name: task.choices.find((c) => c.ok)!.text })
      .click();
  } else if (task.kind === "report") {
    await expect(
      page.getByRole("img", { name: `Clicker reads ${task.clicker}` })
    ).toBeVisible();
    await page.getByLabel("Number you report").fill(String(task.clicker));
    await page.getByRole("button", { name: "Report", exact: true }).click();
    await expect(page.getByText("Recorded", { exact: true })).toBeVisible();
  } else {
    const inOrder = [...task.steps].sort((a, b) => a.rank - b.rank);
    const tap = (label: string) =>
      page.getByRole("button", { name: label, exact: true }).click();
    if (slip) {
      await tap(inOrder[inOrder.length - 1].label);
      await expect(page.getByText("Not yet:")).toBeVisible();
    }
    for (const step of inOrder) await tap(step.label);
    await expect(
      page.getByText(slip ? "In order now" : "In order", { exact: true })
    ).toBeVisible();
  }
};

test.describe("the end of shift practice game (#959)", () => {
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

  test("play a round with one miss to completion", async ({ page }) => {
    await signInAs(page, ADMIN_VOLUNTEER);
    await page.goto("/training/end-of-shift");
    await page.getByRole("button", { name: "Start" }).click();

    // a miss first: it says so and comes back at the end
    await miss(page);
    await page.getByRole("button", { name: "Next", exact: true }).click();
    // one form sort with a slip, so it comes back too
    const queue = [...TASK_IDS.slice(1), TASK_IDS[0], "bundles"];
    for (const [n, id] of queue.entries()) {
      await solve(page, id, id === "bundles" && n < queue.length - 1);
      await page.getByRole("button", { name: "Next", exact: true }).click();
    }
    await expect(page.getByText("Forms bagged, clicker handed off")).toBeVisible();
    await expect(page.getByText("Worth another look:")).toBeVisible();
    await expect(page.getByText(TASKS[0].topic)).toBeVisible();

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

  test("linked from Training and the course", async ({ page }) => {
    await signInAs(page, ADMIN_VOLUNTEER);
    for (const path of ["/training", "/training/random-sampling"]) {
      await page.goto(path);
      await expect(
        page.getByRole("link", { name: /End of shift practice/ })
      ).toBeVisible();
    }
  });
});
