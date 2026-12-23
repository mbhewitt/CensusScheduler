import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { expect, test } from "@playwright/test";

// Every training audio clip has a text version and a name of its own.
const dir = path.join(__dirname, "../../public/training/courses");

test("every audio clip has a name and a transcript", () => {
  const names: string[] = [];
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".json"))) {
    JSON.parse(readFileSync(path.join(dir, file), "utf8"), (key, value) => {
      if (key === "audio")
        for (const clip of value) {
          expect(clip.transcript?.length, clip.src).toBeGreaterThan(40);
          names.push(clip.name);
        }
      return value;
    });
  }
  expect(names.length).toBeGreaterThan(0);
  expect(new Set(names).size).toBe(names.length);
});

test("the transcript opens under the player", async ({ page }) => {
  // the first page with audio is the first section, two pages in
  await page.goto("/training/random-sampling/100845508");
  // the page's text arrives after the reader's progress does
  await expect(page.getByRole("heading", { level: 2 }).first()).toBeVisible();
  const next = page.getByRole("link", { name: "Next" });
  // again if late images pushed the bottom of the page away
  await expect(async () => {
    await page.keyboard.press("End");
    await expect(next).not.toHaveAttribute("aria-disabled", "true", {
      timeout: 1000,
    });
  }).toPass();
  await next.click();
  await expect(page.locator('audio[aria-label="Course overview"]')).toBeVisible();
  await page.getByText("Read the transcript: Course overview").click();
  await expect(
    page.getByText("Welcome to this online training")
  ).toBeVisible();
});
