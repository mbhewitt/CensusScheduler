// Who may read training (Mew 2026-12-31, #992): off-playa, everything under
// /training needs sign-in. On-playa builds and provisioned tablets read it
// without a session, so a walk-up at the Lab can study. Server only
// (middleware, API routes).
import { isProvisionedDevice } from "@/lib/device";
import { readSessionFromCookies } from "@/lib/session";
import { isOnPlaya } from "@/lib/training";

// TRAINING_SIGN_IN=required applies the off-playa rule to an on-playa build
// (the e2e build is one). It can only tighten.
export const trainingNeedsSignIn = () =>
  !isOnPlaya() || process.env.TRAINING_SIGN_IN === "required";

// Cookies are verified, not just present: there is no API layer behind a course
// page or a static file to catch a made-up one.
export const mayReadTraining = (cookies: Partial<Record<string, string>>) =>
  !trainingNeedsSignIn() ||
  isProvisionedDevice(cookies) ||
  readSessionFromCookies(cookies) !== null;

// What the middleware checks with the two above. /training/confirmation and the
// other /api/training routes are not here: they always need a session.
export const isTrainingPath = (path: string) =>
  /^\/training(?!\/confirmation(\/|$))(\/|$)/.test(path) ||
  /^\/api\/training\/(quiz|progress)$/.test(path);
