import { isContentEditor, isSuperAdmin } from "@/lib/authz";
import { withAuth, type ApiHandlerWithSession } from "@/lib/withAuth";

// Wrap an API handler so it requires a valid session AND the SuperAdmin role.
// Used by the SAP management endpoints, which are super-admin only. The 403 is
// enforced server-side here, not just by the client-side AuthGate on the page.
export function withSuperAdmin(handler: ApiHandlerWithSession) {
  return withAuth(async (req, res, session) => {
    if (!(await isSuperAdmin(session.shiftboardId))) {
      return res
        .status(403)
        .json({ statusCode: 403, message: "Super admin role required" });
    }
    return handler(req, res, session);
  });
}

// #795: same, for SuperAdmin or ContentEditor (app copy and email text).
export function withContentEditor(handler: ApiHandlerWithSession) {
  return withAuth(async (req, res, session) => {
    if (!(await isContentEditor(session.shiftboardId))) {
      return res
        .status(403)
        .json({ statusCode: 403, message: "Content editor role required" });
    }
    return handler(req, res, session);
  });
}
