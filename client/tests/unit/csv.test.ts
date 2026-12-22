import assert from "node:assert/strict";
import { test } from "node:test";

import { toCsv } from "../../src/utils/csv";

test("quotes cells and keeps typed text from running as a formula", () => {
  assert.equal(
    toCsv([
      ["a", 'say "hi", ok', null, -0],
      ["=1+1", "+x", "@y", "-z"],
    ]),
    '"a","say ""hi"", ok","","0"\n"\'=1+1","\'+x","\'@y","\'-z"'
  );
});
