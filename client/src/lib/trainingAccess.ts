// Who may read what under /training (#992). Off-playa, a visitor who isn't
// signed in reads the Welcome course and the files it names; everything else
// needs sign-in. On-playa builds and provisioned tablets read everything
// without a session. Server only (middleware, pages, API routes).
import type { CourseIndexEntry } from "@/components/types/training";
import { isProvisionedDevice } from "@/lib/device";
import { readSessionFromCookies } from "@/lib/session";
import { isOnPlaya } from "@/lib/training";

export const OPEN_COURSE = "welcome";

// TRAINING_SIGN_IN=required applies the off-playa rule to an on-playa build
// (the e2e build is one). It can only tighten.
export const trainingNeedsSignIn = () =>
  !isOnPlaya() || process.env.TRAINING_SIGN_IN === "required";

// Cookies are verified, not just present: there is no API layer behind a
// static file or a course page to catch a made-up one.
export const mayReadAllTraining = (cookies: Partial<Record<string, string>>) =>
  !trainingNeedsSignIn() ||
  isProvisionedDevice(cookies) ||
  readSessionFromCookies(cookies) !== null;

// every picture, audio clip and guide a course document names
export const namedFiles = (course: unknown) =>
  new Set<string>(
    JSON.stringify(course ?? null).match(
      /\/training\/(?:assets|guides)\/[^"\\]+/g
    )
  );

// the course page, and a numbered page of it (#954)
const OPEN_PAGE = new RegExp(`^/training(/${OPEN_COURSE}(/\\d+)?)?$`);

// May a signed-out visitor read this path? `welcome` = the Welcome course as
// loaded, so the list of files follows the content.
export const isOpenTrainingPath = (path: string, welcome: unknown) =>
  OPEN_PAGE.test(path) ||
  path === `/training/courses/${OPEN_COURSE}.json` ||
  namedFiles(welcome).has(path);

// the course list for a signed-out visitor: the others are titles only
export const signedOutCourses = (courses: CourseIndexEntry[]) =>
  courses.map((c) =>
    c.slug === OPEN_COURSE ? c : { slug: c.slug, title: c.title }
  );

// published in-app edits (op_content) that belong to a course needing sign-in
export const isGatedTrainingSlug = (slug: string) =>
  slug.startsWith("training.") &&
  !slug.startsWith(`training.${OPEN_COURSE}.`);
