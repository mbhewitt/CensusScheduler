import assert from "node:assert/strict";
import test from "node:test";

import { isTrainingPath } from "@/lib/trainingAccess";

// #992: what the middleware asks sign-in for off-playa. The cookies themselves
// are checked in e2e/tests/58-training-sign-in.spec.ts.
test("every training page, file and answer route is covered", () => {
  for (const p of [
    "/training",
    "/training/",
    "/training/welcome",
    "/training/basics/12",
    "/training/sampling-game",
    "/training/index.json",
    "/training/courses/basics.json",
    "/training/assets/x.jpg",
    "/training/guides/x.pdf",
    "/training/confirmations",
    "/training/basics.rsc",
    "/api/training/quiz",
    "/api/training/progress",
  ])
    assert.ok(isTrainingPath(p), p);
});

test("the completion step and other pages keep their own rules", () => {
  for (const p of [
    "/",
    "/help",
    "/trainings",
    "/training/confirmation",
    "/training/confirmation/XQDDG",
    "/api/training/confirmation/XQDDG",
    "/api/training/refresher",
  ])
    assert.ok(!isTrainingPath(p), p);
});
