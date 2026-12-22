import { readFileSync } from "node:fs";
import path from "node:path";

import { expect, test } from "@playwright/test";

// The six courses hold everything Burning Man Hive held on 2026-12-21: every
// page and quiz question, in Hive's order. Additions of our own are allowed.
const root = path.join(__dirname, "../..");
const json = (file: string) =>
  JSON.parse(readFileSync(path.join(root, file), "utf8"));
const hive: Record<
  string,
  { code: string; items: number[]; questions: number[]; removed: number[] }
> = json("e2e/fixtures/hive-courses-2026.json");

interface INode {
  id: number;
  position: number;
  blocks: { type: string; src?: string; href?: string }[];
  lessons?: INode[];
  quizzes?: (INode & { questions: { id: number }[] })[];
  questions?: { id: number }[];
}

const nodes = (slug: string): INode[] => {
  const c = json(`public/training/courses/${slug}.json`);
  const byPosition = (a: INode, b: INode) => a.position - b.position;
  const top: INode[] = [
    ...c.sections,
    ...(c.ungroupedLessons ?? []),
    ...(c.ungroupedQuizzes ?? []),
  ].sort(byPosition);
  return [
    c.overview,
    ...top.flatMap((n) => [
      n,
      ...[...(n.lessons ?? []), ...(n.quizzes ?? [])].sort(byPosition),
    ]),
  ];
};

test.describe("training matches Hive", () => {
  for (const [slug, want] of Object.entries(hive)) {
    test(`${slug}: pages, questions and completion link`, async ({ page }) => {
      const all = nodes(slug);
      const ids = all.map((n) => n.id);
      expect(ids.filter((id) => want.items.includes(id))).toEqual(want.items);

      const questions = all.flatMap((n) => n.questions ?? []).map((q) => q.id);
      expect(questions).toEqual(expect.arrayContaining(want.questions));
      for (const id of want.removed) expect(questions).not.toContain(id);

      await page.goto(`/training/${slug}`);
      const button = page.locator(
        `a[href="/training/confirmation/${want.code}"]:has(img)`
      );
      await expect(button).toHaveCount(1);
    });
  }

  test("nested lists keep their sub-items", async ({ page }) => {
    await page.goto("/training/random-sampling");
    await expect(
      page.getByRole("listitem").filter({ hasText: /^Water Trucks$/ })
    ).toHaveCSS("list-style-type", "circle");
  });
});
