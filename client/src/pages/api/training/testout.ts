import type { RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import type { Course } from "@/components/types/training";
import { getCourse } from "@/lib/trainingContent";
import { drawMixed } from "@/lib/trainingDraw";
import { coursePages } from "@/lib/trainingPages";
import { courseQuizzes, gradeQuiz } from "@/lib/trainingQuiz";
import { completedEarlierYear, thisYear } from "@/lib/trainingReturning";
import { withAuth } from "@/lib/withAuth";
import { pool } from "lib/database";

// /api/training/testout: a returning volunteer's mixed quiz.
// GET  ?course → { since, passedOn, quiz }. since = last completion in an
//      earlier year (null = not returning, no test-out).
// POST { course, answers } → { passed, correct, total }. 8 of 10 passes and
//      counts every page as read. Which ones were wrong isn't said, and there
//      are three tries a year, so the answers can't be worked out from scores.
const QUESTIONS = 10;
const FEWEST = 5;
const PASS = 0.8;
const TRIES = 3;

const testQuiz = (course: Course, shiftboardId: number) => {
  const questions = drawMixed(
    courseQuizzes(course).map((q) => q.questions),
    QUESTIONS,
    shiftboardId * 31 + thisYear()
  ).map(({ choices, id, image, text }) => ({ choices, id, image, text }));
  return questions.length < FEWEST
    ? null
    : { blocks: [], id: 0, questions, title: "Test-out quiz" };
};

const testout = async (
  req: NextApiRequest,
  res: NextApiResponse,
  { shiftboardId }: { shiftboardId: number }
) => {
  const body =
    req.method === "POST" && typeof req.body === "string"
      ? JSON.parse(req.body || "{}")
      : req.body;
  const slug = String((req.method === "GET" ? req.query : body)?.course ?? "");
  const course = await getCourse(slug);
  if (!course) {
    return res.status(404).json({ statusCode: 404, message: "No such course" });
  }
  const since = await completedEarlierYear(shiftboardId, slug);
  const [[tried]] = await pool.query<RowDataPacket[]>(
    `SELECT COUNT(*) AS tries,
      DATE_FORMAT(MAX(IF(passed, taken_at, NULL)), '%Y-%m-%d') AS passedOn
    FROM op_training_testout
    WHERE shiftboard_id = ? AND course = ? AND taken_at >= ?`,
    [shiftboardId, slug, `${thisYear()}-01-01`]
  );
  const quiz =
    since && Number(tried.tries) < TRIES
      ? testQuiz(course, shiftboardId)
      : null;

  switch (req.method) {
    case "GET": {
      return res
        .status(200)
        .json({ passedOn: tried.passedOn ?? null, quiz, since });
    }
    case "POST": {
      if (!quiz) {
        return res
          .status(403)
          .json({ statusCode: 403, message: "No test-out for this course" });
      }
      const { results } = gradeQuiz(slug, quiz as never, body?.answers ?? {});
      const correct = Object.values(results).filter(Boolean).length;
      const total = quiz.questions.length;
      const passed = correct >= total * PASS;
      await pool.query(
        `INSERT INTO op_training_testout
          (shiftboard_id, course, correct, total, passed)
        VALUES (?, ?, ?, ?, ?)`,
        [shiftboardId, slug, correct, total, passed]
      );
      if (passed) {
        await pool.query(
          `INSERT IGNORE INTO op_training_progress
            (shiftboard_id, course, page_id) VALUES ?`,
          [coursePages(course).map((p) => [shiftboardId, slug, p.id])]
        );
      }
      return res.status(200).json({ correct, passed, total });
    }
    default:
      return res
        .status(405)
        .json({ statusCode: 405, message: "Method not allowed" });
  }
};

export default withAuth(testout);
