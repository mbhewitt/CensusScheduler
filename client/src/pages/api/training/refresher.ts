import type { RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import { NOW_PT } from "@/lib/content";
import { TRAINING_CODE_TO_SLUG } from "@/lib/training";
import { getCourse } from "@/lib/trainingContent";
import { drawMixed } from "@/lib/trainingDraw";
import { courseQuizzes } from "@/lib/trainingQuiz";
import {
  addDays,
  type IRefresherQuestion,
  refresherDue,
} from "@/lib/trainingRefresher";
import { withAuth } from "@/lib/withAuth";
import { pool } from "lib/database";

// /api/training/refresher: the signed-in volunteer's refresher.
// GET  → { doneOn, questions }: questions from the courses they've finished,
//        taken in turn (interleaved). Answers are checked one at a time by
//        /api/training/quiz.
// POST → records that they did it. Nothing else happens: no credit, no email.
const COUNT = 6;

const refresherFor = async (shiftboardId: number) => {
  // every course whose completion role they hold, and when they first got it
  const [completed] = await pool.query<RowDataPacket[]>(
    `SELECT t.code, DATE_FORMAT(MIN(vr.row_start), '%Y-%m-%d') AS since
    FROM op_volunteer_roles AS cur
    JOIN op_trainings AS t ON t.role_id = cur.role_id AND t.delete_training = false
    JOIN op_volunteer_roles FOR SYSTEM_TIME ALL AS vr
      ON vr.shiftboard_id = cur.shiftboard_id AND vr.role_id = cur.role_id
      AND vr.remove_role = false
    WHERE cur.shiftboard_id = ? AND cur.remove_role = false
    GROUP BY t.code`,
    [shiftboardId]
  );
  const [[done]] = await pool.query<RowDataPacket[]>(
    `SELECT DATE_FORMAT(MAX(done_at), '%Y-%m-%d') AS lastDone, COUNT(*) AS times
    FROM op_training_refresher WHERE shiftboard_id = ?`,
    [shiftboardId]
  );
  // event days come from op_dates; none entered for this year = no window
  const [[days]] = await pool.query<RowDataPacket[]>(
    `SELECT DATE_FORMAT(${NOW_PT}, '%Y-%m-%d') AS today,
      DATE_FORMAT(MIN(date), '%Y-%m-%d') AS first,
      DATE_FORMAT(MAX(date), '%Y-%m-%d') AS last
    FROM op_dates
    WHERE delete_date = false AND datename <> 'Training'
      AND YEAR(date) = YEAR(${NOW_PT})`
  );
  const due = refresherDue(
    days.today,
    completed.map((c) => c.since),
    done.lastDone,
    days.first ? { first: days.first, last: days.last } : null
  );

  const groups: IRefresherQuestion[][] = [];
  if (due) {
    for (const { code } of completed) {
      const slug = TRAINING_CODE_TO_SLUG[code];
      const course = slug ? await getCourse(slug) : null;
      if (!course) continue;
      groups.push(
        courseQuizzes(course).flatMap((quiz) =>
          quiz.questions.map(({ choices, id, image, text }) => ({
            choices,
            course: slug,
            courseTitle: course.title,
            id,
            image,
            text,
          }))
        )
      );
    }
  }

  return {
    doneOn:
      done.lastDone && done.lastDone >= addDays(days.today, -14)
        ? done.lastDone
        : null,
    // a different draw each time, the same one on reload
    questions: drawMixed(groups, COUNT, shiftboardId * 31 + Number(done.times)),
  };
};

const refresher = async (
  req: NextApiRequest,
  res: NextApiResponse,
  { shiftboardId }: { shiftboardId: number }
) => {
  if (req.method !== "GET" && req.method !== "POST") {
    return res
      .status(405)
      .json({ statusCode: 405, message: "Method not allowed" });
  }
  const current = await refresherFor(shiftboardId);
  if (req.method === "GET") return res.status(200).json(current);

  if (!current.questions.length) {
    return res.status(409).json({ statusCode: 409, message: "Nothing due" });
  }
  await pool.query(
    "INSERT IGNORE INTO op_training_refresher (shiftboard_id) VALUES (?)",
    [shiftboardId]
  );
  return res.status(201).json({ statusCode: 201, message: "Recorded" });
};

export default withAuth(refresher);
