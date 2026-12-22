import type { ResultSetHeader, RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import { actor } from "@/lib/actor";
import { isContentEditor } from "@/lib/authz";
import { withAuth } from "@/lib/withAuth";
import { pool } from "lib/database";

const FIRST_YEAR = 1986;
const STATUSES = ["proposed", "confirmed", "skipped"];

// #847: the catalogue of the old photo archive (etl/photo_archive_import.py
// fills it). Curators only.
// GET → folders with counts; GET ?folder= → that folder's files.
// PUT { folder, driveIds?, status, year, category, creditShiftboardId }:
// decide the chosen files, or without driveIds every file not yet decided.
const archive = async (
  req: NextApiRequest,
  res: NextApiResponse,
  session: { shiftboardId: number }
) => {
  if (!(await isContentEditor(session.shiftboardId)))
    return res
      .status(403)
      .json({ statusCode: 403, message: "ContentEditor role required" });
  const fail = (message: string) =>
    res.status(400).json({ statusCode: 400, message });

  if (req.method === "GET") {
    const { folder } = req.query;
    if (typeof folder === "string") {
      const [files] = await pool.query<RowDataPacket[]>(
        `SELECT drive_id AS driveId, file_name AS name, file_date AS date,
          year, category, status
        FROM op_photo_archive WHERE folder_path = ? ORDER BY file_name`,
        [folder]
      );
      return res.status(200).json(files);
    }
    // the form starts from what is proposed, else from what was decided
    const pick = (column: string) =>
      `COALESCE(MAX(CASE WHEN status = 'proposed' THEN ${column} END), MAX(${column}))`;
    const count = (status: string) =>
      `CAST(SUM(status = '${status}') AS SIGNED) AS ${status}`;
    const [folders] = await pool.query<RowDataPacket[]>(
      `SELECT folder_path AS folder, COUNT(*) AS total,
        ${STATUSES.map(count).join(", ")},
        ${pick("year")} AS year, ${pick("category")} AS category,
        MAX(credit_shiftboard_id) AS creditShiftboardId
      FROM op_photo_archive GROUP BY folder_path ORDER BY folder_path`
    );
    return res.status(200).json(folders);
  }

  if (req.method !== "PUT")
    return res
      .status(405)
      .json({ statusCode: 405, message: "Method not allowed" });

  const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
  const { driveIds, folder, status } = body ?? {};
  if (typeof folder !== "string" || !STATUSES.includes(status))
    return fail("Need a folder and a status.");
  if (
    driveIds !== undefined &&
    !(
      Array.isArray(driveIds) &&
      driveIds.length &&
      driveIds.every((id) => typeof id === "string")
    )
  )
    return fail("No files chosen.");

  // skipping or reopening changes only the status; confirming records the rest
  const set: [string, unknown][] = [["status", status]];
  if (status === "confirmed") {
    const year = Number(body.year);
    if (
      !Number.isInteger(year) ||
      year < FIRST_YEAR ||
      year > new Date().getFullYear()
    )
      return fail(`A year from ${FIRST_YEAR} on is needed to confirm.`);
    const category = String(body.category ?? "").trim();
    if (category.length > 64) return fail("The category is too long.");
    const credit = body.creditShiftboardId ?? null;
    if (credit !== null) {
      const [found] = await pool.query<RowDataPacket[]>(
        "SELECT 1 FROM op_volunteers WHERE shiftboard_id = ?",
        [credit]
      );
      if (!found.length) return fail("Unknown photographer.");
    }
    set.push(
      ["year", year],
      ["category", category],
      ["credit_shiftboard_id", credit]
    );
  }

  const [done] = await pool.query<ResultSetHeader>(
    `UPDATE op_photo_archive
    SET ${set.map(([column]) => `${column} = ?`).join(", ")}, changed_by = ${actor()}
    WHERE folder_path = ? AND ${driveIds ? "drive_id IN (?)" : "status = 'proposed'"}`,
    [...set.map(([, value]) => value), folder, ...(driveIds ? [driveIds] : [])]
  );
  return res.status(200).json({ updated: done.affectedRows });
};

export default withAuth(archive);
