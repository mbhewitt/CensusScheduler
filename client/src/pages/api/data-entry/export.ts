import type { NextApiResponse } from "next";

import { entryAccess, loadForms, loadLayout } from "@/lib/dataEntry";
import { longCsv, wideCsv } from "@/lib/dataEntry.logic";
import { entryKeyReady } from "@/lib/entryCrypto";
import { withAuth } from "@/lib/withAuth";

// #734 GET ?year&format=wide|long: the full download for the statistician.
// wide = today's spreadsheet (a column per form); long = form × field rows.
const exportCsv = withAuth(async (req, res: NextApiResponse, session) => {
  if (req.method !== "GET") {
    return res
      .status(405)
      .json({ statusCode: 405, message: "Method not allowed" });
  }
  if (!(await entryAccess(req, session)).export) {
    return res.status(403).json({ statusCode: 403, message: "Not allowed" });
  }
  if (!entryKeyReady()) {
    return res
      .status(503)
      .json({ statusCode: 503, message: "No data key on this server." });
  }
  const year = Number(req.query.year);
  const fields = await loadLayout(year);
  if (!fields) {
    return res.status(404).json({ statusCode: 404, message: "No such year" });
  }
  const forms = await loadForms("e.year = ?", [year]);
  const long = req.query.format === "long";
  const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "");
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="census-${year}-${long ? "long" : "wide"}-${stamp}.csv"`
  );
  return res.status(200).send((long ? longCsv : wideCsv)(fields, forms) + "\n");
});

export default exportCsv;
