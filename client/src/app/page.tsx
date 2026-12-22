import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { Home } from "@/app/Home";
import { readSessionFromCookies, SESSION_COOKIE_NAME } from "@/lib/session";

export const metadata = {
  // Absolute base so the share-card image (opengraph-image.png) resolves to the
  // live domain; without it Next emits a localhost URL that scrapers can't fetch.
  metadataBase: new URL("https://volunteers.census.burningman.org"),
  title: "Census | Home",
};
// Signed in, Home is your own checklist page (#815, Chipper 2026-10-30,
// option A): sent there on the server, so the splash page never flashes first.
// The splash stays readable at /home (footer: About Census).
const HomePage = async () => {
  const value = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  const session = readSessionFromCookies({ [SESSION_COOKIE_NAME]: value });
  if (session) redirect(`/volunteers/${session.shiftboardId}/info`);
  // render
  // ------------------------------------------------------------
  return <Home />;
};

export default HomePage;
