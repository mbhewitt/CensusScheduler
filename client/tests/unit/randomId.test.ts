import { strict as assert } from "node:assert";
import { afterEach, test } from "node:test";

import { pool } from "lib/database";
import { generateNewUserShiftboardId } from "../../src/lib/newUserId";
import { generateId } from "../../src/utils/generateId";
import { randomId } from "../../src/utils/randomId";

afterEach(() => {
  delete process.env.NODE_ID_PARITY;
});

// every id is free: these tests are about which ids get tried
pool.query = (async () => [[]]) as unknown as typeof pool.query;

const sample = async (make: () => Promise<number>) =>
  Promise.all(Array.from({ length: 200 }, make));

for (const [parity, rest] of [
  ["odd", 1],
  ["even", 0],
] as const) {
  test(`NODE_ID_PARITY=${parity}: every new id is ${parity}`, async () => {
    process.env.NODE_ID_PARITY = parity;
    for (const id of await sample(() => generateId("SELECT ?"))) {
      assert.ok(id % 2 === rest && id > 0 && id <= 1_000_000, `${id}`);
    }
    for (const id of await sample(generateNewUserShiftboardId)) {
      assert.ok(id % 2 === rest, `${id}`);
      assert.ok(id > 10_000_000 && id <= 20_000_000, `${id}`);
    }
  });
}

test("randomId stays inside its range and never returns the floor", () => {
  for (const parity of ["", "odd", "even"]) {
    process.env.NODE_ID_PARITY = parity;
    const seen = new Set(Array.from({ length: 500 }, () => randomId(0, 4)));
    const want = { "": [1, 2, 3, 4], even: [2, 4], odd: [1, 3] }[parity];
    assert.deepEqual([...seen].sort(), want);
  }
});

test("a misspelt NODE_ID_PARITY mints nothing", () => {
  process.env.NODE_ID_PARITY = "Odd";
  assert.throws(() => randomId(0, 4), /NODE_ID_PARITY/);
});
