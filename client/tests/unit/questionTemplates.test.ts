import { strict as assert } from "node:assert";
import { test } from "node:test";

import { checkQuestions, QUESTION_TEMPLATES } from "../../src/lib/forms";

test("each ready-made question saves once its choices are typed (#922)", () => {
  for (const { name, question } of QUESTION_TEMPLATES) {
    const q = { ...question, id: "q1" };
    if (q.type === "choice") {
      // no names are invented here: the shortlist comes from suggestions
      assert.deepEqual(q.options, []);
      assert.match(checkQuestions([q]) ?? "", /at least two choices/);
      q.options = ["First synthetic name", "Second synthetic name"];
    }
    assert.equal(checkQuestions([q]), null, name);
  }
});
