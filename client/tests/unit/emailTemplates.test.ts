import assert from "node:assert/strict";
import { test } from "node:test";

import { EMAIL_TEMPLATES, fillTemplate } from "../../src/lib/emailTemplates";

test("built-in text fills to the pre-#795 email body", () => {
  const t = EMAIL_TEMPLATES.find((x) => x.slug === "email.assignment.self")!;
  assert.equal(
    fillTemplate(t.html, {
      link: "https://x/",
      name: "",
      shift: "Greeter\n  Fri • 9 – 1",
      via: "",
    }),
    "Hi,\n\nYou're assigned to the following Census shift:\n\nGreeter\n  Fri • 9 – 1\n\nA calendar invite is attached.\n\nManage your shifts: https://x/"
  );
});

test("every merge field in a built-in template is declared", () => {
  for (const t of EMAIL_TEMPLATES) {
    const used = [...t.html.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]);
    assert.deepEqual([...new Set(used)].sort(), [...t.fields].sort(), t.slug);
  }
});
