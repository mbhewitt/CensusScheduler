import fs from "fs";
import path from "path";

import { test, expect, request } from "@playwright/test";

import {
  cleanupAllTestData,
  closePool,
  getPool,
  insertVolunteer,
} from "../helpers/db";
import { buildSessionCookieHeader } from "../helpers/session";
import { makeTestVolunteer } from "../fixtures/test-data";

// The volunteer's own SAP download follows the pass's status.
const volunteer = makeTestVolunteer({
  shiftboardId: 9_000_880,
  playaName: "E2E Passholder",
  worldName: "Pass Holder",
  email: "e2e-passholder@test.local",
  passcode: "8800",
});
const SAP_ID = 9_000_881;
const FILES = process.env.SAP_FILES_DIR ?? "/tmp/census-e2e-saps/";
const FILE = `e2e-sap-${SAP_ID}.pdf`;

test.describe("SAP download follows the pass's status", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await insertVolunteer(volunteer);
    fs.mkdirSync(FILES, { recursive: true });
    fs.writeFileSync(path.join(FILES, FILE), "%PDF-1.4 made-up pass");
    const db = getPool();
    await db.execute("DELETE FROM op_saps WHERE sap_id = ?", [SAP_ID]);
    await db.execute(
      `INSERT INTO op_saps (sap_id, filename, shiftboard_id, date_id, sap_date, burn_year)
       VALUES (?, ?, ?, 8, '2026-08-26', 2026)`,
      [SAP_ID, FILE, volunteer.shiftboardId]
    );
  });

  test.afterAll(async () => {
    await getPool().execute("DELETE FROM op_saps WHERE sap_id = ?", [SAP_ID]);
    fs.rmSync(path.join(FILES, FILE), { force: true });
    await cleanupAllTestData();
    await closePool();
  });

  // status, can download, event date the page names
  for (const [status, held, date] of [
    ["assigned", false, "2026-08-26"],
    ["received", true, "2026-08-26"],
    ["burned", false, null],
    ["available", false, null],
  ] as const) {
    test(`${status} pass`, async () => {
      await getPool().execute(
        "UPDATE op_saps SET status = ? WHERE sap_id = ?",
        [status, SAP_ID]
      );
      const ctx = await request.newContext({
        baseURL: "http://localhost:3000",
        extraHTTPHeaders: {
          Cookie: buildSessionCookieHeader(volunteer.shiftboardId),
        },
      });
      const download = await ctx.get(
        `/api/volunteers/${volunteer.shiftboardId}/sap/${SAP_ID}`
      );
      const info = await ctx.get(
        `/api/volunteers/${volunteer.shiftboardId}/info`
      );
      const { sapStatus } = await info.json();
      await ctx.dispose();

      expect(download.status()).toBe(held ? 200 : 404);
      expect(sapStatus.sapFile?.sapId ?? null).toBe(held ? SAP_ID : null);
      expect(sapStatus.earnedSapDate).toBe(date);
    });
  }
});
