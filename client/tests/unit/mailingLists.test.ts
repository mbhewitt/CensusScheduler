import { strict as assert } from "node:assert";
import { test } from "node:test";

import { planListSync } from "../../src/lib/mailingLists";

const account = (over = {}) => ({
  doNotContact: false,
  email: "Ada@Example.org",
  onList: false,
  shiftboardId: 1,
  wants: false,
  ...over,
});
const on = ["owner@example.org", "ada@example.org"];
const off = ["owner@example.org"];
const plan = (over: object, members: string[], refused?: string[]) =>
  planListSync([account(over)], members, refused);

test("a tick adds and an untick removes", () => {
  assert.deepEqual(plan({ wants: true }, off).add, ["Ada@Example.org"]);
  assert.deepEqual(plan({ onList: true }, on).remove, ["ada@example.org"]);
});

test("once the real list matches there is nothing to do", () => {
  const nothing = { add: [], remove: [], seen: [] };
  assert.deepEqual(plan({}, off), nothing);
  assert.deepEqual(plan({ onList: true, wants: true }, on), nothing);
});

test("already on the list, or just added: the account is marked as on it", () => {
  const seen = [{ isMember: true, shiftboardId: 1 }];
  assert.deepEqual(plan({}, on), { add: [], remove: [], seen });
  assert.deepEqual(plan({ wants: true }, on), { add: [], remove: [], seen });
});

test("someone who left through Google is unticked, never added again", () => {
  assert.deepEqual(plan({ onList: true, wants: true }, off), {
    add: [],
    remove: [],
    seen: [{ isMember: false, shiftboardId: 1 }],
  });
});

test("DoNotContact is never added, and can still come off", () => {
  assert.deepEqual(plan({ doNotContact: true, wants: true }, off).add, []);
  assert.equal(plan({ doNotContact: true, onList: true }, on).remove.length, 1);
});

test("a Gmail address is the same person with or without dots", () => {
  const email = "a.da@gmail.com";
  const listed = ["ADA@gmail.com"];
  assert.equal(plan({ email }, listed).seen.length, 1);
  // comes off under the spelling the list has
  assert.deepEqual(plan({ email, onList: true }, listed).remove, listed);
  // elsewhere a dot is a different person
  assert.equal(plan({ email: "a.da@example.org" }, on).seen.length, 0);
});

test("what the job could not change goes back to what the list says", () => {
  assert.deepEqual(plan({ wants: true }, off, ["ada@example.org"]), {
    add: [],
    remove: [],
    seen: [{ isMember: false, shiftboardId: 1 }],
  });
  // e.g. someone who manages the list unticked it
  assert.deepEqual(plan({ onList: true }, on, ["ada@example.org"]), {
    add: [],
    remove: [],
    seen: [{ isMember: true, shiftboardId: 1 }],
  });
});
