import assert from "node:assert/strict";
import { test } from "node:test";

import { safeReturnTo } from "../../src/utils/safeReturnTo";

test("safeReturnTo: honors a returnTo to the user's OWN volunteer page", () => {
  assert.equal(safeReturnTo("/volunteers/42/info", 42), "/volunteers/42/info");
  assert.equal(safeReturnTo("/volunteers/42/schedule", 42), "/volunteers/42/schedule");
});

test("safeReturnTo: rejects ANOTHER volunteer's page (the Miah/Lizard King bug)", () => {
  assert.equal(safeReturnTo("/volunteers/999/info", 42), "/volunteers/42/info");
  assert.equal(safeReturnTo("/volunteers/999/schedule", 42), "/volunteers/42/info");
});

test("safeReturnTo: honors safe shared pages", () => {
  assert.equal(safeReturnTo("/shifts", 42), "/shifts");
  assert.equal(safeReturnTo("/training/confirmation/abc", 42), "/training/confirmation/abc");
});

test("safeReturnTo: falls back for missing / external / non-path values", () => {
  assert.equal(safeReturnTo(null, 42), "/volunteers/42/info");
  assert.equal(safeReturnTo(undefined, 42), "/volunteers/42/info");
  assert.equal(safeReturnTo("https://evil.example.com", 42), "/volunteers/42/info");
  assert.equal(safeReturnTo("javascript:alert(1)", 42), "/volunteers/42/info");
});

test("safeReturnTo: only paths on this site", () => {
  for (const bad of [
    "//other.invalid",
    "///other.invalid",
    "/\\other.invalid",
    "\\\\other.invalid",
    "/\t/other.invalid",
    "/\n/other.invalid",
    " /shifts",
    "/shifts ",
    "/shifts\u0000",
    "/..//other.invalid",
    "/.//other.invalid",
    "/%2e%2e//other.invalid",
    "/a/..//other.invalid",
    "https://other.invalid/shifts",
    "other.invalid",
    "?x=1",
    "",
  ])
    assert.equal(safeReturnTo(bad, 42), "/volunteers/42/info", bad);
  // as a ?returnTo= value arrives: decoded once
  for (const encoded of [
    "%2F%2Fother.invalid",
    "%2F%5Cother.invalid",
    "%2F%09%2Fother.invalid",
    "https%3A%2F%2Fother.invalid",
  ]) {
    const value = new URLSearchParams(`returnTo=${encoded}`).get("returnTo");
    assert.equal(safeReturnTo(value, 42), "/volunteers/42/info", encoded);
  }
});

test("safeReturnTo: keeps the query and hash of a path on this site", () => {
  for (const good of [
    "/",
    "/shifts?date=2026-08-31#open",
    "/volunteers/42/info#profile",
    "/api/dust?dust_redirect=https%3A%2F%2Fdust.events%2Fa",
    "/shifts?next=//x",
  ])
    assert.equal(safeReturnTo(good, 42), good);
});
