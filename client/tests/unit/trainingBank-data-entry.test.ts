import { test } from "node:test";

import { checkBank } from "./bankCheck";

test("data-entry: every section asked about, every answer explained", () =>
  checkBank("data-entry", { explained: true }));
