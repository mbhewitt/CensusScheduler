import assert from "node:assert/strict";
import { test } from "node:test";

import {
  EMAIL_CATALOG,
  matchesCategory,
  unlistedTemplates,
} from "../../src/lib/emailCatalog";
import { EMAIL_TEMPLATES } from "../../src/lib/emailTemplates";

test("each category is described once", () => {
  const categories = EMAIL_CATALOG.map((k) => k.category);
  assert.equal(new Set(categories).size, categories.length);
});

test("a trailing * matches the numbered categories", () => {
  const invite = EMAIL_CATALOG.find((k) => k.category === "form-invite:*")!;
  const welcome = EMAIL_CATALOG.find((k) => k.category === "welcome")!;
  assert.ok(matchesCategory(invite, "form-invite:12"));
  assert.ok(!matchesCategory(welcome, "welcome-back"));
});

test("every editable email is listed under an entry or as not described", () => {
  const listed = EMAIL_CATALOG.flatMap((k) => k.text.map((t) => t.slug));
  const rest = unlistedTemplates().map((t) => t.slug);
  assert.deepEqual(
    [...new Set([...listed, ...rest])].sort(),
    EMAIL_TEMPLATES.map((t) => t.slug).sort()
  );
});
