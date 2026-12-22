import assert from "node:assert/strict";
import { test } from "node:test";

import { cleanMastered, hasAll } from "../../src/lib/masteredSet";
import { SCENE_IDS, SCENES } from "../../src/lib/safetyScene";

test("every scene mixes hazards with safe things, each explained", () => {
  assert.equal(new Set(SCENE_IDS).size, SCENES.length);
  for (const scene of SCENES) {
    const arts = scene.spots.map((s) => s.art);
    assert.equal(new Set(arts).size, arts.length, scene.id);
    assert.ok(scene.spots.some((s) => s.hazard), scene.id);
    assert.ok(scene.spots.some((s) => !s.hazard), scene.id);
    for (const s of scene.spots) assert.ok(s.why && s.look && s.topic, s.art);
  }
});

test("the three hazards the backlog names are in it", () => {
  const hazards = SCENES.flatMap((s) => s.spots.filter((x) => x.hazard));
  for (const art of ["stopped", "goggles", "back"]) {
    assert.ok(hazards.some((s) => s.art === art), art);
  }
});

test("completion needs every scene", () => {
  const clean = cleanMastered(SCENE_IDS);
  assert.equal(hasAll(SCENE_IDS)(clean({ done: ["day"] })!), false);
  assert.equal(hasAll(SCENE_IDS)(clean({ done: SCENE_IDS })!), true);
});
