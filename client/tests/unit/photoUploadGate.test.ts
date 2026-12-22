import assert from "node:assert/strict";
import { test } from "node:test";

process.env.SESSION_SECRET ??= "test-secret";

import { buildDeviceCookie } from "../../src/lib/device";
import { photoUploadsClosed } from "../../src/lib/onPlaya";

test("photo uploads are closed on playa and on Census tablets", () => {
  const [name, value] = buildDeviceCookie("e2e").split(";")[0].split("=");
  const tablet = { [name]: value };
  // [on-playa build, override, cookies, closed]
  const cases: [string, string, Record<string, string>, boolean][] = [
    ["true", "", {}, true],
    ["true", "true", {}, false],
    ["true", "true", tablet, true],
    ["false", "", {}, false],
    ["false", "", tablet, true],
  ];
  for (const [build, override, cookies, closed] of cases) {
    process.env.NEXT_PUBLIC_PIN_ENABLED = build;
    process.env.PHOTO_UPLOADS_ON_PLAYA = override;
    assert.equal(photoUploadsClosed(cookies), closed, `${build} ${override}`);
  }
});
