import { expect, type Page, test } from "@playwright/test";
import type { RowDataPacket } from "mysql2";

import {
  type Case,
  makeCase,
  record,
  spotComplete,
  type SpotState,
  type Where,
} from "../../src/lib/spotTheError";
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

// #967: the Spot the error game, and migration 155
const ROLE = 2000155;
const API = "/api/training/game/spot";

const PART: Record<Exclude<Where, "extra" | "missing">, RegExp> = {
  lane: /^Lane circled/,
  mark: /^Skip or Vehicle Veto/,
  number: /^Clicker number/,
  person: /^Person number/,
  port: /^Port circled/,
  shift: /^Calendar circled/,
};
const button = (page: Page, name: string) =>
  page.getByRole("button", { exact: true, name });
const part = (page: Page, form: number, name: RegExp) =>
  page
    .getByRole("region", { name: `Form ${form + 1}` })
    .getByRole("button", { name });

// tap everything planted, then say you're done
const solve = async (page: Page, c: Case) => {
  for (const p of c.planted) {
    if (p.field === "missing") await button(page, "A form is missing").click();
    else if (p.field === "extra")
      await button(page, "There's a form too many").click();
    else await part(page, p.forms[0], PART[p.field]).click();
  }
  await button(page, "I've checked it all").click();
};

test.describe("Spot the error (#967)", () => {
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

  test("a miss is shown; catching every kind completes", async ({ page }) => {
    test.slow();
    await signInAs(page, ADMIN_VOLUNTEER);
    for (const from of [
      "/training",
      "/training/random-sampling",
      "/training/data-entry",
    ]) {
      await page.goto(from);
      await expect(
        page.getByRole("link", { name: /Spot the error/ })
      ).toHaveAttribute("href", "/training/spot-the-error");
    }

    let state: SpotState = { cases: 0, found: [], missed: {}, seed: 5 };
    const put = (s: unknown) =>
      page.request.put(API, { data: JSON.stringify({ state: s }) });
    expect((await put({ ...state, cases: -1 })).status()).toBe(400);
    expect((await put(state)).status()).toBe(200);

    await page.goto("/training/spot-the-error");
    await expect(
      page.getByRole("heading", { name: "Worked example" })
    ).toBeVisible();
    await button(page, "My turn").click();
    state = { ...state, cases: 1 };

    // wrong path: tap something that's right, then give up
    let c = makeCase(state);
    const [planted] = c.planted;
    const fine = (["port", "shift"] as const).find((f) => f !== planted.field)!;
    await part(page, 0, PART[fine]).click();
    await expect(page.getByRole("status")).toContainText("form 1 is right");
    await button(page, "I've checked it all").click();
    await expect(page.getByText(/^Missed/)).toBeVisible();
    state = record(state, c, [], 1);
    await button(page, "Next case").click();

    for (let i = 0; i < 60 && !spotComplete(state); i++) {
      // a round ends every five cases
      if ((state.cases - 1) % 5 === 0) await button(page, "Next round").click();
      c = makeCase(state);
      await expect(
        page.getByRole("heading", { exact: true, name: `Case ${state.cases}` })
      ).toBeVisible();
      await solve(page, c);
      await expect(
        page.getByText(/^(You caught it|All \d+ caught|Nothing was wrong)/)
      ).toBeVisible();
      state = record(
        state,
        c,
        c.planted.map((_, k) => k),
        0
      );
      await button(page, "Next case").click();
    }
    expect(spotComplete(state)).toBe(true);
    await expect(page.getByText(/recorded on your account/)).toBeVisible();

    const read = async () => (await page.request.get(API)).json();
    await expect.poll(async () => (await read()).completedAt).not.toBeNull();
    const [rows] = await getPool().query<RowDataPacket[]>(
      `SELECT add_role FROM op_volunteer_roles
       WHERE shiftboard_id = ? AND role_id = ?`,
      [ADMIN_VOLUNTEER.shiftboardId, ROLE]
    );
    expect(rows).toHaveLength(1);
  });
});
