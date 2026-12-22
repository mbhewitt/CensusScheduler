import assert from "node:assert/strict";
import { test } from "node:test";

import { ROLE_SUPER_ADMIN_ID } from "../../src/constants";
import { isPreviewAllowed } from "../../src/hooks/useIsOnPlaya";

// #645: the on-playa preview needs the switch AND the super admin role.
test("on-playa preview: super admins with the switch on, nobody else", () => {
  const admin = [{ id: ROLE_SUPER_ADMIN_ID, name: "Admin" }];
  const other = [{ id: 2, name: "Other" }];
  assert.equal(isPreviewAllowed(true, admin), true);
  assert.equal(isPreviewAllowed(false, admin), false);
  assert.equal(isPreviewAllowed(undefined, admin), false);
  // a switch left on in the tab does nothing for anyone else
  assert.equal(isPreviewAllowed(true, other), false);
  assert.equal(isPreviewAllowed(true, []), false);
});
