import type { NextApiRequest, NextApiResponse } from "next";

import { readSessionFromRequest } from "@/lib/session";
import { getCourse } from "@/lib/trainingContent";
import {
  checkQuestion,
  courseQuizzes,
  gradeQuiz,
} from "@/lib/trainingQuiz";
import { pool } from "lib/database";

// POST /api/training/quiz { course, quizId, answers: { questionId: choiceId } }
// → { passed, results: { questionId: boolean } } (#817). Anyone can practice;
// a pass is recorded for a signed-in volunteer, and "Record my completion"
// needs every quiz in the course passed.
// POST { course, questionId, choiceId } → { correct, answer, why }: one quick
// check between pages. Nothing is recorded.
const quiz = async (req: NextApiRequest, res: NextApiResponse) => {
  if (req.method !== "POST") {
    return res
      .status(405)
      .json({ statusCode: 405, message: "Method not allowed" });
  }
  const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
  const slug = String(body?.course ?? "");
  const course = await getCourse(slug);
  if (body?.questionId !== undefined) {
    const question = (course ? courseQuizzes(course) : [])
      .flatMap((q) => q.questions)
      .find((q) => q.id === Number(body.questionId));
    const choiceId = Number(body.choiceId);
    if (!question?.choices.some((c) => c.id === choiceId)) {
      return res
        .status(404)
        .json({ statusCode: 404, message: "No such question" });
    }
    return res.status(200).json(checkQuestion(slug, question, choiceId));
  }
  const found = course
    ? courseQuizzes(course).find((q) => q.id === Number(body?.quizId))
    : undefined;
  if (!found || !body?.answers || typeof body.answers !== "object") {
    return res.status(404).json({ statusCode: 404, message: "No such quiz" });
  }
  const graded = gradeQuiz(slug, found, body.answers);
  const session = await readSessionFromRequest(req);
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
