import { renewedSessionCookie } from "@/lib/session";
import { withAuth, type ApiHandlerWithSession } from "@/lib/withAuth";

// GET /api/auth/session — returns 200 + shiftboardId if the
// census-session cookie is currently valid, 401 otherwise.
//
// Purpose: let the client cheaply detect "client state thinks signed in
// but the server-side cookie is gone" so it can clear stale React /
// localStorage state and stop rendering the authenticated branch of
// the UI. See issue #389.
//
// #467: also the one place a sliding session is renewed. The client calls it
// while the person is using the app (useSessionValidation), so background
// polls elsewhere never keep a session alive.
const sessionHandler: ApiHandlerWithSession = (req, res, session) => {
  if (req.method !== "GET") {
    return res.status(404).json({ statusCode: 404, message: "Not found" });
  }
  const renewed = renewedSessionCookie(session, req.cookies);
  if (renewed) res.setHeader("Set-Cookie", renewed);
  return res.status(200).json({
    statusCode: 200,
    shiftboardId: session.shiftboardId,
    sliding: renewed !== null,
  });
};

export default withAuth(sessionHandler);
