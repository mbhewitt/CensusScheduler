import assert from "node:assert/strict";
import { test } from "node:test";

import { compareRoles, roleGroup, roleLabel } from "../../src/lib/roleLabels";

test("roles get a plain name and one group, first match wins", () => {
  assert.equal(roleLabel("NoLogin"), "Sign-in blocked");
  assert.equal(roleLabel("Core Crew"), "Core Crew");
  assert.equal(roleGroup("Census Training Lead"), "Leads");
  assert.equal(roleGroup("TrainingWelcomeComplete"), "Training and onboarding");
  assert.equal(roleGroup("SetupStrikeVC"), "Access and admin");
  assert.equal(roleGroup("Census Data Entry Lead"), "Leads");
  assert.equal(roleGroup("campingLocation"), "Camping, ticket and pass");
  assert.equal(roleGroup("DoNotContact"), "Account and contact");
  assert.equal(roleGroup("A role made next year"), "Crew and jobs");
});

test("roles sort by group, then by plain name", () => {
  const sorted = ["Core Crew", "NoCamping", "Admin", "BxB Sampler"]
    .map((name) => ({ name }))
    .sort(compareRoles)
    .map((r) => r.name);
  assert.deepEqual(sorted, ["Admin", "BxB Sampler", "Core Crew", "NoCamping"]);
});
