import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import {
  expandRoles,
  type Facts,
  type Grant,
  isAllowed,
  PERMISSIONS,
} from "../../src/lib/permissions.logic";

const ADMIN = 1;
const SHIFT_LEAD_ROLE = 92220;
const VC = 2000052;

const g = (over: Partial<Grant>): Grant => ({
  granteeId: null,
  granteeType: "role",
  place: "any",
  relationship: "everyone",
  subject: "any",
  windowKey: null,
  ...over,
});
const facts = (over: Partial<Facts> = {}): Facts => ({
  isSelf: false,
  leadOnShift: false,
  onPlaya: false,
  onShift: false,
  openWindows: new Set(),
  roleIds: new Set(),
  signedIn: true,
  subjectIsLead: null,
  ...over,
});

// mirrors migration 045's check-in seed
const CHECK_IN = [
  g({ granteeId: ADMIN }),
  g({ granteeType: "shift_lead" }),
  g({ granteeType: "signed_in", place: "on_playa", windowKey: "checkin" }),
  g({ granteeType: "anyone", place: "on_playa", windowKey: "walkup_checkin" }),
];

test("R4: outside the window a lead only runs shifts they lead", () => {
  const lead = { onPlaya: true, roleIds: new Set([SHIFT_LEAD_ROLE]) };
  assert.equal(isAllowed(CHECK_IN, facts(lead)), false);
  assert.equal(
    isAllowed(CHECK_IN, facts({ ...lead, leadOnShift: true })),
    true
  );
  // inside the window on playa nothing changes (Mew 11/30): anyone signed in
  assert.equal(
    isAllowed(
      CHECK_IN,
      facts({ onPlaya: true, openWindows: new Set(["checkin"]) })
    ),
    true
  );
  assert.equal(
    isAllowed(CHECK_IN, facts({ openWindows: new Set(["checkin"]) })),
    false
  );
  assert.equal(isAllowed(CHECK_IN, facts({ roleIds: new Set([ADMIN]) })), true);
  assert.equal(isAllowed(CHECK_IN, facts()), false);
});

test("signed-out tablet: on playa and in the walk-up window only", () => {
  const guest = { onPlaya: true, signedIn: false };
  assert.equal(isAllowed(CHECK_IN, facts(guest)), false);
  assert.equal(
    isAllowed(
      CHECK_IN,
      facts({ ...guest, openWindows: new Set(["walkup_checkin"]) })
    ),
    true
  );
  // roles and lead positions never count signed out
  assert.equal(
    isAllowed(
      CHECK_IN,
      facts({ leadOnShift: true, roleIds: new Set([ADMIN]), signedIn: false })
    ),
    false
  );
});

// R5 + R10: leads review non-leads on their shift; VCs review anyone
const REVIEW = [
  g({ granteeType: "shift_lead", subject: "non_lead" }),
  g({ granteeId: VC }),
];
test("R5/R10: a lead can't review a lead; a VC can", () => {
  const lead = { leadOnShift: true };
  assert.equal(
    isAllowed(REVIEW, facts({ ...lead, subjectIsLead: false })),
    true
  );
  assert.equal(
    isAllowed(REVIEW, facts({ ...lead, subjectIsLead: true })),
    false
  );
  // not on the shift: unknown, so no
  assert.equal(
    isAllowed(REVIEW, facts({ ...lead, subjectIsLead: null })),
    false
  );
  assert.equal(
    isAllowed(REVIEW, facts({ roleIds: new Set([VC]), subjectIsLead: true })),
    true
  );
});

test("R7: on-playa cancel by the shift's leads, not off playa", () => {
  const cancel = [g({ granteeType: "shift_lead", place: "on_playa" })];
  assert.equal(
    isAllowed(cancel, facts({ leadOnShift: true, onPlaya: true })),
    true
  );
  assert.equal(isAllowed(cancel, facts({ leadOnShift: true })), false);
});

test("self grants need the person acted on to be the actor", () => {
  const self = [g({ granteeType: "signed_in", relationship: "self" })];
  assert.equal(isAllowed(self, facts({ isSelf: true })), true);
  assert.equal(isAllowed(self, facts()), false);
});

test("every permission the migration seeds is in the catalog", () => {
  const sql = readFileSync(
    new URL("../../../migrations/045_permission_grants.sql", import.meta.url),
    "utf8"
  );
  const used = [...sql.matchAll(/'([a-z_]+:[a-z_]+)'/g)].map((m) => m[1]);
  assert.ok(used.length > 10);
  for (const p of used) assert.ok(p in PERMISSIONS, p);
});

test("cascading roles: a department VC is a VC; cycles stop", () => {
  const inc = [
    [2000053, VC],
    [VC, 7],
    [7, 2000053],
  ] as const;
  assert.deepEqual(
    [...expandRoles([2000053], inc)].sort((a, b) => a - b),
    [7, 2000052, 2000053]
  );
  assert.deepEqual([...expandRoles([9], inc)], [9]);
});
