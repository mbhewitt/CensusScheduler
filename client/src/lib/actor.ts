import { AsyncLocalStorage } from "node:async_hooks";

import { escape } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import { deviceName, readDeviceFromCookies } from "@/lib/device";

// Who is making this request's DB writes (#620 part 2). withAuth runs each
// handler inside actorStore.run(), so any code on that request (helpers,
// emails, transactions) can stamp changed_by without passing it around.
// Outside a request (crons, startup jobs, ETL) there is no actor: NULL =
// "system".
export const actorStore = new AsyncLocalStorage<{
  device?: string | null;
  shiftboardId?: number;
}>();

// The store for a request: who (if signed in) and which tablet (item 9,
// Mew 2026-11-29: check-in versions record the tablet).
export const requestActor = (req: NextApiRequest, shiftboardId?: number) => ({
  device: deviceName(readDeviceFromCookies(req.cookies)),
  shiftboardId,
});

// SQL literal for op_volunteer_shifts.changed_device: the tablet's number or
// id, escaped, or NULL off a tablet. Set on every write so a version never
// inherits the previous writer's tablet.
export const actorDevice = (): string => {
  const device = actorStore.getStore()?.device;
  return device ? escape(device) : "NULL";
};

// SQL literal for changed_by: a validated integer or NULL. Interpolated
// rather than a ? placeholder so adding it never shifts existing params.
export const actor = (): string => {
  const id = actorStore.getStore()?.shiftboardId;
  return Number.isSafeInteger(id) ? String(id) : "NULL";
};

// #875: machine writers that go through the API (Bearer CRON_SECRET) stamp a
// fixed negative id per job, so row history names the job instead of blaming
// whoever wrote last. "hand-fix" is for one-off SQL fixes, each logged in #875.
export const SYSTEM_ACTORS = {
  "account-erasure": -4,
  "discord-roles": -3,
  "email-queue": -2,
  "hand-fix": -9,
  "reconcile-id": -1,
} as const;
const SYSTEM_NAMES: Record<number, string> = Object.fromEntries(
  Object.entries(SYSTEM_ACTORS).map(([name, id]) => [id, `system: ${name}`])
);

// History label for a changed_by: playa name, a system job, #id, or system.
export const actorLabel = (
  changedBy: number | null,
  playaName: string | null
) =>
  playaName ??
  (changedBy == null
    ? "system"
    : (SYSTEM_NAMES[Number(changedBy)] ?? `#${changedBy}`));

// Machine-to-machine route: Bearer CRON_SECRET, writes stamped as the job.
export const withSystem =
  (
    job: keyof typeof SYSTEM_ACTORS,
    handler: (req: NextApiRequest, res: NextApiResponse) => unknown
  ) =>
  (req: NextApiRequest, res: NextApiResponse) => {
    const secret = process.env.CRON_SECRET;
    if (!secret || req.headers.authorization !== `Bearer ${secret}`) {
      return res.status(401).json({ statusCode: 401, message: "Unauthorized" });
    }
    if (req.method !== "POST") {
      return res
        .status(405)
        .json({ statusCode: 405, message: "Method not allowed" });
    }
    return actorStore.run({ shiftboardId: SYSTEM_ACTORS[job] }, () =>
      handler(req, res)
    );
  };
