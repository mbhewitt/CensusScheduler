import assert from "node:assert/strict";
import { test } from "node:test";

import sharp from "sharp";

import {
  applyEdits,
  cleanEdits,
  cleanTags,
  defaultPhotoYear,
  toStoredJpeg,
} from "../../src/lib/photos";

const photo = (width: number, height: number) =>
  sharp({ create: { background: "#c00", channels: 3, height, width } })
    .withExif({ IFD0: { Copyright: "someone" } })
    .jpeg()
    .toBuffer();

test("stored copy is capped at 4096 and has no metadata (GPS goes)", async () => {
  const raw = await photo(6000, 3000);
  assert.ok((await sharp(raw).metadata()).exif);
  const j = await toStoredJpeg(raw);
  assert.deepEqual([j.width, j.height], [4096, 2048]);
  assert.equal((await sharp(j.bytes).metadata()).exif, undefined);
});

test("small photos are not enlarged; junk is refused", async () => {
  const j = await toStoredJpeg(await photo(800, 600));
  assert.deepEqual([j.width, j.height], [800, 600]);
  await assert.rejects(toStoredJpeg(Buffer.from("not a photo")));
});

test("edits rotate first, then crop the rotated photo", async () => {
  const original = await photo(400, 200);
  const e = await applyEdits(original, {
    crop: { height: 0.25, left: 0, top: 0, width: 0.5 },
    rotate: 90,
  });
  // rotated to 200x400, then half the width and a quarter of the height
  assert.deepEqual([e.width, e.height], [100, 100]);
});

test("cleanEdits rejects bad turns and crops off the edge", () => {
  assert.equal(cleanEdits({ rotate: 45 }), null);
  assert.equal(
    cleanEdits({
      crop: { height: 1, left: 0.6, top: 0, width: 0.5 },
      rotate: 0,
    }),
    null
  );
  assert.deepEqual(cleanEdits({ rotate: 270 }), { rotate: 270 });
});

test("tags are deduped and lowercased; the year is the last Burn", () => {
  assert.equal(cleanTags(" Gate, gate,Airport ,"), "gate, airport");
  assert.equal(defaultPhotoYear(new Date("2026-11-30T12:00:00")), 2026);
  assert.equal(defaultPhotoYear(new Date("2027-01-10T12:00:00")), 2026);
  assert.equal(defaultPhotoYear(new Date("2027-08-20T12:00:00")), 2027);
});
