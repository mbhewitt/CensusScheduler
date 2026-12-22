import { test } from "node:test";

import { checkBank, slugs } from "./bankCheck";

for (const slug of slugs) {
  test(`${slug}: question bank matches its answer key`, () => checkBank(slug));
}
