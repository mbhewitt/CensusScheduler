import type { RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import { readSessionFromRequest } from "@/lib/session";
import { slugToTrainingCode } from "@/lib/training";
import { getCourse } from "@/lib/trainingContent";
import { coursePages, firstOpen } from "@/lib/trainingPages";
import { doneIds } from "@/lib/trainingProgress";
import { pool } from "lib/database";

// /api/training/progress (#954), open to whoever can read the course pages:
// GET  ?course → { done: page ids, completed } (completed = holds the
//      course's training role: everything is open as a reference)
// POST { course, pageId } → the page was read to the bottom. Pages go in
//      order, so 409 if an earlier page isn't done. Quizzes count once
//      passed (/api/training/quiz). Signed out: nothing is recorded.
const progress = async (req: NextApiRequest, res: NextApiResponse) => {
  const body =
    req.method === "POST" && typeof req.body === "string"
      ? JSON.parse(req.body || "{}")
      : req.body;
  const slug = String((req.method === "GET" ? req.query : body)?.course ?? "");
  const course = await getCourse(slug);
  if (!course) {
    return res.status(404).json({ statusCode: 404, message: "No such course" });
  }
  const session = await readSessionFromRequest(req);
  const done = session ? await doneIds(session.shiftboardId, slug) : new Set();

  switch (req.method) {
    case "GET": {
      const code = slugToTrainingCode(slug);
      let completed = false;
      if (session && code) {
        const [rows] = await pool.query<RowDataPacket[]>(
          `SELECT 1 FROM op_trainings AS t
          JOIN op_volunteer_roles AS vr ON vr.role_id = t.role_id
          WHERE t.code = ? AND t.delete_training = false
            AND vr.shiftboard_id = ? AND vr.remove_role = false
          LIMIT 1`,
          [code, session.shiftboardId]
        );
        completed = rows.length > 0;
      }
      return res.status(200).json({ completed, done: [...done] });
    }
    case "POST": {
      const pages = coursePages(course);
      const index = pages.findIndex((p) => p.id === Number(body?.pageId));
      if (index < 0 || pages[index].kind === "quiz") {
        return res
          .status(404)
          .json({ statusCode: 404, message: "No such page" });
      }
      if (!session) return res.status(200).json({ recorded: false });
      const open = firstOpen(pages, done as Set<number>);
      if (open !== -1 && index > open) {
        return res
          .status(409)
          .json({ statusCode: 409, message: "Read the earlier pages first." });
      }
      await pool.query(
        `INSERT IGNORE INTO op_training_progress (shiftboard_id, course, page_id)
        VALUES (?, ?, ?)`,
        [session.shiftboardId, slug, pages[index].id]
      );
      return res.status(200).json({ recorded: true });
    }
    default:
      return res
        .status(405)
        .json({ statusCode: 405, message: "Method not allowed" });
  }
};

export default progress;
