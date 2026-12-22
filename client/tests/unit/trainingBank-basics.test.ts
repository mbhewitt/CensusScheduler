import { test } from "node:test";

import { checkBank } from "./bankCheck";

test("basics: every section asked about, every answer explained", () =>
  checkBank("basics", { explained: true }));
