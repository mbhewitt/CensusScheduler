import type { NextApiRequest, NextApiResponse } from "next";

import { readSessionFromRequest } from "@/lib/session";
import { mayReadAllTraining, OPEN_COURSE } from "@/lib/trainingAccess";
import { getCourse } from "@/lib/trainingContent";
import { courseQuizzes, gradeQuiz } from "@/lib/trainingQuiz";
import { pool } from "lib/database";

// POST /api/training/quiz { course, quizId, answers: { questionId: choiceId } }
// → { passed, results: { questionId: boolean } } (#817). Anyone can practice a
// course they can read (#992: off-playa signed out, that is Welcome); a pass is
// recorded for a signed-in volunteer, and "Record my completion" needs every
// quiz in the course passed.
const quiz = async (req: NextApiRequest, res: NextApiResponse) => {
  if (req.method !== "POST") {
    return res
      .status(405)
      .json({ statusCode: 405, message: "Method not allowed" });
  }
  const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
  const slug = String(body?.course ?? "");
  const session = await readSessionFromRequest(req);
  if (!session && slug !== OPEN_COURSE && !mayReadAllTraining(req.cookies)) {
    return res
      .status(401)
      .json({ statusCode: 401, message: "Authentication required" });
  }
  const course = await getCourse(slug);
  const found = course
    ? courseQuizzes(course).find((q) => q.id === Number(body?.quizId))
    : undefined;
  if (!found || !body?.answers || typeof body.answers !== "object") {
    return res.status(404).json({ statusCode: 404, message: "No such quiz" });
  }
  const graded = gradeQuiz(slug, found, body.answers);
  if (graded.passed && session) {
    await pool.query(
      `INSERT IGNORE INTO op_training_quiz_pass (shiftboard_id, course, quiz_id)
      VALUES (?, ?, ?)`,
      [session.shiftboardId, slug, found.id]
    );
  }
  return res.status(200).json(graded);
};

export default quiz;
