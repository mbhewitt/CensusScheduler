import { test } from "node:test";

import { checkBank } from "./bankCheck";

test("outreach: every section asked about, every answer explained", () =>
  checkBank("outreach", { explained: true }));
