import assert from "node:assert/strict";
import { test } from "node:test";

import { fetchProvisioned } from "../../src/hooks/useDeviceProvisioned";

test("concurrent device checks share one request", async () => {
  let calls = 0;
  globalThis.fetch = (async () => {
    calls++;
    return { json: async () => ({ provisioned: true }) };
  }) as unknown as typeof fetch;
  const results = await Promise.all([1, 2, 3].map(() => fetchProvisioned()));
  assert.deepEqual(results, [true, true, true]);
  assert.equal(calls, 1);
  // a later check (after the first settles) asks again
  await fetchProvisioned();
  assert.equal(calls, 2);
});
