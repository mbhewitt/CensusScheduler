import { test } from "node:test";

import { checkBank } from "./bankCheck";

test("random-sampling: every section asked about, every answer explained", () =>
  checkBank("random-sampling", { explained: true }));
