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

test("every merge field in a built-in subject + body is declared", () => {
  for (const t of EMAIL_TEMPLATES) {
    const used = [...(t.html + t.subject).matchAll(/\{\{(\w+)\}\}/g)].map(
      (m) => m[1]
    );
    assert.deepEqual([...new Set(used)].sort(), [...t.fields].sort(), t.slug);
  }
});

test("subject fills on one line; an empty field drops its space", () => {
  const t = EMAIL_TEMPLATES.find((x) => x.slug === "email.shift-rescheduled")!;
  assert.equal(
    fillTemplate(t.subject, {
      day: "Fri 8/28",
      shiftName: "Greeter",
      time: "",
    }),
    "Census: Greeter moved to Fri 8/28"
  );
});
