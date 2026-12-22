import dayjs from "dayjs";
import type { Pool, RowDataPacket } from "mysql2/promise";

import { emailText } from "@/lib/emailTemplates";
import type { enqueueEmail } from "lib/mail";

const APP_BASE_URL =
  process.env.APP_BASE_URL ?? "https://volunteers.census.burningman.org";

// #311 (parked): tell someone their Setup Access Pass can be downloaded. Off
// until the deployment sets SAP_READY_EMAIL=1.
export async function sendSapReadyEmail(
  pool: Pool,
  enqueue: typeof enqueueEmail,
  shiftboardId: number,
  sapDate: string
): Promise<void> {
  if (process.env.SAP_READY_EMAIL !== "1") return;
  const [[volunteer]] = await pool.query<RowDataPacket[]>(
    "SELECT playa_name, email FROM op_volunteers WHERE shiftboard_id = ? AND delete_volunteer = false",
    [shiftboardId]
  );
  if (!volunteer?.email) return;
  const { bodyText, subject } = await emailText(pool, "email.sap-ready", {
    date: dayjs(sapDate).format("ddd, MMM D"),
    link: `${APP_BASE_URL}/volunteers/${shiftboardId}/info`,
    name: volunteer.playa_name,
  });
  await enqueue({
    to: volunteer.email,
    subject,
    bodyText,
    category: "sap-ready",
    recipientShiftboardId: shiftboardId,
  });
}
