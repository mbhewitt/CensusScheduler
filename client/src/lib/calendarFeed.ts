import { createHash, randomBytes } from "node:crypto";

import { isProvisionedDevice } from "@/lib/device";

// #798 "my shifts": a private calendar link per volunteer. Off unless
// CALENDAR_FEED_ENABLED=true.
export const calendarFeedEnabled = () =>
  process.env.CALENDAR_FEED_ENABLED === "true";

export const hashFeedKey = (key: string) =>
  createHash("sha256").update(key).digest("hex");

export const newFeedKey = () => randomBytes(32).toString("base64url");

// not from a shared Census tablet: a link outlives the 5-minute session there
export const canManageFeed = (cookies: Partial<Record<string, string>>) =>
  calendarFeedEnabled() && !isProvisionedDevice(cookies);
