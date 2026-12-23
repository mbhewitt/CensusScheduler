import assert from "node:assert/strict";
import { test } from "node:test";

import { cspObligation } from "../../lib/cspObligation";

const staff = { points: null, role: "Staff", roleId: 2000006 };
const lab = { points: 16, role: "CensusLabCamp", roleId: 2000009 };
const ticket = { points: 14, role: "CensusTicket", roleId: 2000011 };

test("holding nothing that needs CSP owes none", () => {
  assert.deepEqual(cspObligation([], false), { required: 0, why: [] });
  assert.equal(cspObligation([staff], false).required, 0);
});

test("the largest applicable threshold, not the sum", () => {
  assert.equal(cspObligation([], true).required, 12);
  assert.equal(cspObligation([ticket], true).required, 14);
  assert.deepEqual(cspObligation([lab, ticket], true), {
    required: 16,
    why: ["CensusLabCamp 16", "CensusTicket 14", "SAP 12"],
  });
});

test("Staff are excused except for camping", () => {
  assert.equal(cspObligation([staff, ticket], true).required, 0);
  assert.deepEqual(cspObligation([staff, ticket, lab], true), {
    required: 16,
    why: ["CensusLabCamp 16"],
  });
});
