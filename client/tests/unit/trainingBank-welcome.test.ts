import { test } from "node:test";

import { checkBank } from "./bankCheck";

test("welcome: every section asked about, every answer explained", () =>
  checkBank("welcome", { explained: true }));
