import type { RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import type { Course, INode } from "@/components/types/training";
import { getCourse } from "@/lib/trainingContent";
import { coursePages } from "@/lib/trainingPages";
import { doneIds } from "@/lib/trainingProgress";
import { completedEarlierYear } from "@/lib/trainingReturning";
import { withAuth } from "@/lib/withAuth";
import { pool } from "lib/database";

// GET /api/training/changes?course → { since, pages }: for a volunteer who
// finished the course in an earlier year, the pages that are new or edited
// since then. since = null: not returning.
const hiveEdits = (course: Course) =>
  new Map<number, string>(
    [
      course.overview,
      ...course.sections.flatMap((s) => [s, ...s.lessons, ...s.quizzes]),
      ...(course.ungroupedLessons ?? []),
      ...(course.ungroupedQuizzes ?? []),
    ]
      .filter((n): n is INode => !!n)
      .map((n) => [n.id, String(n.updatedAt ?? "").slice(0, 10)])
  );

const changes = async (
  req: NextApiRequest,
  res: NextApiResponse,
  { shiftboardId }: { shiftboardId: number }
) => {
  if (req.method !== "GET") {
    return res
      .status(405)
      .json({ statusCode: 405, message: "Method not allowed" });
  }
  const slug = String(req.query.course ?? "");
  const course = await getCourse(slug);
  if (!course) {
    return res.status(404).json({ statusCode: 404, message: "No such course" });
  }
  const since = await completedEarlierYear(shiftboardId, slug);
  if (!since) return res.status(200).json({ pages: [], since });

  // published in the app since then
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT DISTINCT slug FROM op_content
    WHERE slug LIKE ? AND NOT is_draft AND DATE(valid_from) > ?`,
    [`training.${slug}.%`, since]
  );
  const published = new Set(rows.map((r) => r.slug));
  const edited = hiveEdits(course);
  const read = await doneIds(shiftboardId, slug);
  const pages = coursePages(course).flatMap((p) => {
    // never read: added since (only meaningful if they read it here before)
    if (read.size && !read.has(p.id))
      return [{ id: p.id, isNew: true, title: p.title }];
    return published.has(p.contentSlug) || (edited.get(p.id) ?? "") > since
      ? [{ id: p.id, isNew: false, title: p.title }]
      : [];
  });
  return res.status(200).json({ pages, since });
};

export default withAuth(changes);
