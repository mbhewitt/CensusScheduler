import { test } from "node:test";

import { checkBank } from "./bankCheck";

test("databeast: every section asked about, every answer explained", () =>
  checkBank("databeast", { explained: true }));
