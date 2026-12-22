import assert from "node:assert/strict";
import { test } from "node:test";

import { CONTACT_RECIPIENT_LABELS } from "../../src/constants";
import { FACTS, factFrom } from "../../src/lib/facts";

test("every contact To option has an editable forward", () => {
  for (const to of CONTACT_RECIPIENT_LABELS) {
    const fact = FACTS.find((f) => "to" in f && f.to === to);
    assert.ok(fact, to);
    assert.match(factFrom({}, fact.slug), /@/);
  }
});

test("published forward wins; published empty stops emailing", () => {
  const slug = "fact.contact.data-nerds";
  assert.equal(
    factFrom({ [slug]: "<p>a@x.org, b@x.org</p>" }, slug),
    "a@x.org, b@x.org"
  );
  assert.equal(factFrom({ [slug]: "<p></p>" }, slug), "");
  assert.equal(
    factFrom({ "fact.survey.link": "<p>x</p>" }, "fact.survey.link.qr"),
    "https://census.burningman.org"
  );
  assert.equal(
    factFrom(
      { "fact.survey.link": "<p>x</p>", "fact.survey.link.qr": "" },
      "fact.survey.link.qr"
    ),
    "x"
  );
});
