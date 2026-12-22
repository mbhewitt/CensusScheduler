import type { NextApiRequest, NextApiResponse } from "next";

import { withSystem } from "@/lib/actor";
import { enqueueEmail } from "lib/mail";

// POST /api/cron/email-queue (#875): the ETL email jobs (onboarding welcome,
// off-season welcome, backfills) queue mail here instead of INSERTing into
// op_email_queue directly. Body: { to, subject, bodyText, bodyHtml?,
// category, replyTo? } → 201 { id }. Bearer CRON_SECRET.
const CATEGORY_RE = /^[a-z0-9][a-z0-9_-]{0,49}$/;
const EMAIL_RE = /^[^\s@<>,]+@[^\s@<>,]+\.[^\s@<>,]+$/;

const emailQueue = async (req: NextApiRequest, res: NextApiResponse) => {
  const { bodyHtml, bodyText, category, replyTo, subject, to } =
    typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body;
  if (
    typeof to !== "string" ||
    !EMAIL_RE.test(to) ||
    typeof subject !== "string" ||
    !subject.trim() ||
    typeof bodyText !== "string" ||
    !bodyText.trim() ||
    (bodyHtml != null && typeof bodyHtml !== "string") ||
    (replyTo != null && typeof replyTo !== "string") ||
    typeof category !== "string" ||
    !CATEGORY_RE.test(category)
  ) {
    return res.status(400).json({
      statusCode: 400,
      message: "Need to, subject, bodyText and category",
    });
  }
  const { id } = await enqueueEmail({
    bodyHtml: bodyHtml ?? undefined,
    bodyText,
    category,
    replyTo: replyTo ?? undefined,
    subject,
    to,
  });
  return res.status(201).json({ id });
};

export default withSystem("email-queue", emailQueue);
