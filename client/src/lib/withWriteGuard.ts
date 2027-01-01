import { extractActingAsToken } from "@/lib/actingAs";
import { isAdmin, isFormEditor, isSuperAdmin } from "@/lib/authz";
import { PUBLISH_HEADER } from "@/lib/drafts";
import { isOnPlayaRequest } from "@/lib/onPlaya";
import { can } from "@/lib/permissions";
import type { Permission } from "@/lib/permissions.logic";
import { withAuth, type ApiHandlerWithSession } from "@/lib/withAuth";

// Gate MUTATIONS (non-GET) on an API route to a role, enforced server-side.
// Reads (GET) are left to the auth middleware (logged-in) so we don't break
// pages that list this data. Fixes routes that previously had no server-side
// role check at all (#595 / #596-B / #535). `level` = the minimum role for a
// write: "admin" (Admin or SuperAdmin) or "superadmin" (SuperAdmin only).
// `draft` (#907): the route's writes are setup edits that go through
// /api/drafts; a write is only taken as the publish of a draft (the publish
// header), and FormEditors publish (Mew 2026-11-29). `permission` (#940):
// holding it also allows the write, and the publish (e.g. ShiftEditor).
// `guardReads` (#869): reading needs the same right as writing, for setup data
// that lists shifts before they open.
export function withWriteGuard(
  handler: ApiHandlerWithSession,
  level: "admin" | "superadmin",
  {
    draft = false,
    guardReads = false,
    permission,
  }: { draft?: boolean; guardReads?: boolean; permission?: Permission } = {}
) {
  return withAuth(async (req, res, session) => {
    const held = () =>
      permission
        ? can(session, permission, { onPlaya: isOnPlayaRequest(req.cookies) })
        : false;
    // Mew 2026-11-29 (B): pumpkin publishes directly; withAuth has already
    // verified its Bearer, and it still needs a FormEditor acting-as user
    const publish =
      req.headers[PUBLISH_HEADER] ||
      extractActingAsToken(req.headers.authorization);
    if (
      guardReads &&
      req.method === "GET" &&
      !(await isSuperAdmin(session.shiftboardId)) &&
      !(await held())
    ) {
      return res
        .status(403)
        .json({ statusCode: 403, message: "Shift setup access required" });
    }
    if (draft && publish && req.method !== "GET") {
      if (!(await isFormEditor(session.shiftboardId)) && !(await held())) {
        return res
          .status(403)
          .json({ statusCode: 403, message: "FormEditor role required" });
      }
      return handler(req, res, session);
    }
    if (req.method && req.method !== "GET") {
      const ok =
        (level === "superadmin"
          ? await isSuperAdmin(session.shiftboardId)
          : await isAdmin(session.shiftboardId)) || (await held());
      if (!ok) {
        return res.status(403).json({
          statusCode: 403,
          message:
            level === "superadmin"
              ? "Admin role required"
              : "Admin role required",
        });
      }
      if (draft) {
        return res.status(409).json({
          statusCode: 409,
          message: "This change saves as a draft. Publish it from Drafts.",
        });
      }
    }
    return handler(req, res, session);
  });
}
