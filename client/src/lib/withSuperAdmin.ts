import { isContentEditor, isSuperAdmin } from "@/lib/authz";
import { isOnPlayaRequest } from "@/lib/onPlaya";
import { can } from "@/lib/permissions";
import { withAuth, type ApiHandlerWithSession } from "@/lib/withAuth";

// Wrap an API handler so it requires a valid session AND the SuperAdmin role.
// Used by the SAP management endpoints, which are super-admin only. The 403 is
// enforced server-side here, not just by the client-side AuthGate on the page.
export function withSuperAdmin(handler: ApiHandlerWithSession) {
  return withAuth(async (req, res, session) => {
    if (!(await isSuperAdmin(session.shiftboardId))) {
      return res
        .status(403)
        .json({ statusCode: 403, message: "Admin role required" });
    }
    return handler(req, res, session);
  });
}

// #795: same, for SuperAdmin or ContentEditor (app copy and email text).
// #817: training:edit also opens the training.* pages (and image uploads,
// which the training editor needs too).
export function withContentEditor(
  handler: ApiHandlerWithSession,
  { images = false } = {}
) {
  return withAuth(async (req, res, session) => {
    const training =
      images || String(req.query.slug ?? "").startsWith("training.");
    if (
      !(await isContentEditor(session.shiftboardId)) &&
      !(
        training &&
        (await can(session, "training:edit", {
          onPlaya: isOnPlayaRequest(req.cookies),
        }))
      )
    ) {
      return res
        .status(403)
        .json({ statusCode: 403, message: "Content editor role required" });
    }
    return handler(req, res, session);
  });
}
