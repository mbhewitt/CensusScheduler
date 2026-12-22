import { expect, test } from "@playwright/test";

import {
  assignRole,
  cleanupAllTestData,
  closePool,
  getPool,
  insertFullShift,
  insertVolunteer,
} from "../helpers/db";
import {
  FUTURE_SHIFT,
  makeTestVolunteer,
  ROLE_BEHAVIORAL_STANDARDS_ID,
  signInAs,
} from "../fixtures/test-data";

// #884 (Mew): each position's description under its name on Shift Detail.
const volunteer = makeTestVolunteer({ shiftboardId: 9_000_561 });
const DESCRIPTION = [
  "Count **vehicles** at the gate and wave the next one on.",
  "Ask each driver the three questions on the card.",
  "Hand the tally sheet to the Shift Lead at the end.",
  "Bring water, a hat and closed-toe shoes.",
].join("\n");

test.describe("Position descriptions on Shift Detail (#884)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await insertVolunteer(volunteer);
    await assignRole(volunteer.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
    await insertFullShift(FUTURE_SHIFT);
    await getPool().query(
      "UPDATE op_position_type SET position_details = ? WHERE position_type_id = ?",
      [DESCRIPTION, FUTURE_SHIFT.positionTypeId]
    );
  });

  test.afterAll(async () => {
    await cleanupAllTestData();
    await closePool();
  });

  for (const [name, viewport] of [
    ["desktop table", { width: 1440, height: 900 }],
    ["phone cards", { width: 390, height: 844 }],
  ] as const) {
    test(`shown under the name, before any sign-up: ${name}`, async ({
      page,
    }) => {
      test.slow();
      await signInAs(page, volunteer);
      await page.setViewportSize(viewport);
      await page.goto(`/shifts/${FUTURE_SHIFT.shiftTimesId}/volunteers`);
      await expect(page.getByText("Count vehicles at the gate")).toBeVisible();
      // rendered like other descriptions (bold), not as raw text
      await expect(
        page.locator("strong", { hasText: "vehicles" })
      ).toBeVisible();
      // long text starts as a preview
      const last = page.getByText("Bring water, a hat");
      const clipped = () =>
        last.evaluate((element) => {
          const box = element.parentElement!;
          return box.scrollHeight > box.clientHeight;
        });
      expect(await clipped()).toBe(true);
      await page.getByRole("button", { name: "More", exact: true }).click();
      await expect(
        page.getByRole("button", { name: "Less", exact: true })
      ).toBeVisible();
      expect(await clipped()).toBe(false);
    });
  }
});
