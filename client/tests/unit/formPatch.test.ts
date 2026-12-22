import assert from "node:assert/strict";
import { test } from "node:test";

import { formPatchProblem } from "../../src/lib/forms";

// #1062: the same words whether a draft is saved or published
test("a form change is refused for the field that is wrong", () => {
  assert.equal(formPatchProblem({}), null);
  assert.equal(
    formPatchProblem({ closesAt: null, status: "published", title: "Ok" }),
    null
  );
  assert.equal(formPatchProblem({ title: " " }), "Title can't be blank.");
  assert.equal(
    formPatchProblem({ status: "live" }),
    "Status is draft or published."
  );
  assert.match(formPatchProblem({ opensAt: "soon" }) ?? "", /Dates look like/);
  assert.match(formPatchProblem({ questions: "none" }) ?? "", /a list/);
  assert.match(formPatchProblem({ inviteRoleIds: ["1"] }) ?? "", /role ids/);
});
