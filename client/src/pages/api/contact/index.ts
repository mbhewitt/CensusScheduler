import { NextApiRequest, NextApiResponse } from "next";
import type { ResultSetHeader, RowDataPacket } from "mysql2";

import type { IReqContact } from "@/components/types/contact";
import { CONTACT_APP_FEEDBACK_LABEL } from "@/constants";
import { FACTS, getFact } from "@/lib/facts";
import { isName } from "@/lib/setupRules";
import { enqueueEmail } from "lib/mail";
import { pool } from "lib/database";

// Every contact-form message is posted to the private ops channel #census-prod
// (Mew 2026-11-27, #623/#724), including the sender's name and email, which
// is allowed there and only there. The webhook URL is a secret: env only,
// never committed. Not configured = skip with a warning; the op_messages row
// and the email below are the canonical record either way.
const postContactToDiscord = async (
  messageId: number,
  { email, isReplyWanted, message, name, to }: IReqContact
): Promise<void> => {
  const url = process.env.CENSUS_PROD_CONTACT_WEBHOOK;
  if (!url) {
    console.warn(
      `[contact] CENSUS_PROD_CONTACT_WEBHOOK not set; skipping Discord post for op_messages.id=${messageId}`
    );
    return;
  }
  const env =
    process.env.NEXT_PUBLIC_PIN_ENABLED !== "false" ? "on playa" : "online";
  const when = new Date().toLocaleString("en-US", {
    timeZone: "America/Los_Angeles",
    dateStyle: "medium",
    timeStyle: "short",
  });
  const header =
    `Contact form (${to}) sent ${env} at ${when}, message #${messageId}\n` +
    `From: ${name || "Anonymous"} <${email}>, wants reply: ${isReplyWanted ? "yes" : "no"}\n\n`;
  // Discord hard-caps content at 2000 chars, so truncate the message if needed.
  const room = 2000 - header.length - 3;
  const body = message.length > room ? `${message.slice(0, room)}...` : message;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      // No pings, whatever the message contains.
      body: JSON.stringify({
        content: header + body,
        allowed_mentions: { parse: [] },
      }),
    });
    if (!res.ok) {
      console.error(
        `[contact] Discord webhook ${res.status} for #${messageId}`
      );
    }
  } catch (err) {
    console.error(
      `[contact] Discord webhook post failed for #${messageId}:`,
      err
    );
  }
};

// #312: the form was a black hole — `op_messages` row written, no email
// sent. Now we also enqueue the email via #307. The DB write is still
// the canonical "we got your message" — an enqueue failure logs but
// does not fail the form submission.
//
// The "to" field arriving from the form is a recipient *label*
// (e.g. "Volunteer Coordinator"), not an email address. We store the
// label in op_messages.to (human-readable history) and map it through
// its fact (lib/facts.ts, editable on /shared-text) to get the address list for the SMTP send.
// "Send me a reminder" is a self-reminder marker with no SMTP target —
// we skip the enqueue and just keep the op_messages row.
const buildSubject = (name: string, wantsReply: boolean): string =>
  `[Census contact] from ${name || "Anonymous"} (${wantsReply ? "reply wanted" : "no reply needed"})`;

const buildBody = (
  { email, isReplyWanted, message, name, to }: IReqContact,
  messageId: number
): string => {
  const lines = [
    `From: ${name || "Anonymous"} <${email}>`,
    `Routed to category: ${to}`,
    `Wants reply: ${isReplyWanted ? "yes" : "no"}`,
  ];
  // App feedback: surface the shared ID so the email and the Discord post line up.
  if (to === CONTACT_APP_FEEDBACK_LABEL) {
    lines.push(`Tablet app feedback ID #${messageId}`);
  }
  lines.push(
    "",
    "--- Message ---",
    message,
    "",
    `Stored as op_messages.id = ${messageId}`
  );
  return lines.join("\n");
};

const MAX_MESSAGE = 5000;
// messages accepted per hour, by sender address and by network address
const LIMIT_PER_EMAIL = 5;
const LIMIT_PER_IP = 20;

const parse = (text: unknown): Partial<IReqContact> => {
  try {
    return JSON.parse(String(text)) ?? {};
  } catch {
    return {};
  }
};

const contact = async (req: NextApiRequest, res: NextApiResponse) => {
  switch (req.method) {
    // post
    // ------------------------------------------------------------
    case "POST": {
      // store message
      const body = parse(req.body) as IReqContact;
      const { email, isReplyWanted, message, name, to } = body;
      if (
        ![name, email, to].every((v) => isName(v)) ||
        !isName(message, MAX_MESSAGE)
      ) {
        return res.status(400).json({
          statusCode: 400,
          message: `Please fill in your name, email, recipient and a message of up to ${MAX_MESSAGE} characters.`,
        });
      }

      // the proxy sets x-real-ip (nginx/census.conf)
      const ip = String(
        req.headers["x-real-ip"] ?? req.socket.remoteAddress ?? ""
      ).slice(0, 45);
      // ponytail: count, then insert, so a burst of parallel requests can get
      // a few past the limit; take a lock if that ever matters
      const [[recent]] = await pool.query<RowDataPacket[]>(
        `SELECT COALESCE(SUM(LOWER(email)=LOWER(?)), 0) AS by_email,
          COALESCE(SUM(ip=?), 0) AS by_ip
        FROM op_messages
        WHERE \`timestamp\` > NOW() - INTERVAL 1 HOUR`,
        [email, ip]
      );
      if (
        Number(recent.by_email) >= LIMIT_PER_EMAIL ||
        Number(recent.by_ip) >= LIMIT_PER_IP
      ) {
        return res.status(429).json({
          statusCode: 429,
          message: "We have your recent messages. Please try again in an hour.",
        });
      }

      const [result] = await pool.query<ResultSetHeader>(
        // must use backticks for "to" keyword
        "INSERT INTO op_messages (email, message, name, `to`, wants_reply, ip) VALUES (?, ?, ?, ?, ?, ?)",
        [email, message, name, to, isReplyWanted, ip]
      );

      // Best-effort: a webhook failure must not fail the form submission.
      await postContactToDiscord(result.insertId, body);

      // Best-effort send. Per #312 acceptance: enqueue failure does
      // NOT fail the form submission — the row write above is the
      // canonical record. Headers per the domain-admin contract:
      // From locked to census@burningmail.burningman.org (default in
      // enqueueEmail), Reply-To = volunteer's email, Cc = VC list.
      const fact = FACTS.find((f) => "to" in f && f.to === to);
      const recipientEmails = fact && (await getFact(pool, fact.slug));
      if (!recipientEmails) {
        // "Send me a reminder" or an unknown label — no SMTP target.
        console.warn(
          `[contact] no email target for to=${JSON.stringify(to)} (op_messages.id=${result.insertId}); skipping enqueue`
        );
      } else {
        try {
          await enqueueEmail({
            to: recipientEmails,
            cc: "censusvc@burningman.org",
            replyTo: email,
            subject: buildSubject(name, isReplyWanted),
            bodyText: buildBody(body, result.insertId),
            category: "contact-form",
          });
        } catch (err) {
          console.error(
            `[contact] enqueueEmail failed for op_messages.id=${result.insertId}:`,
            err
          );
        }
      }

      return res.status(201).json({
        statusCode: 201,
        message: "Created",
      });
    }

    // default
    // ------------------------------------------------------------
    default: {
      // send error message
      return res.status(404).json({
        statusCode: 404,
        message: "Not found",
      });
    }
  }
};

export default contact;
