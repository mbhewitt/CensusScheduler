import { PUBLISH_HEADER } from "@/lib/drafts";

// Set by Layout when the signed-in user is an admin: errors then carry the raw
// server response text too (#105). Server never sends DB details to anyone.
export const errorDetail = { show: false };

// the status rides along so a page can tell "you may not see this" from a fault
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
  }
}
export const refusedStatus = (error: unknown) =>
  error instanceof ApiError && (error.status === 401 || error.status === 403)
    ? error.status
    : null;

// One place that turns a failed response into an Error for the toasts (#105):
// the server's JSON `message` if there is one, else "Database error" for a
// 5xx / non-JSON body (e.g. Next's plain "Internal Server Error"), else a
// generic status line. Admins also get the raw response text appended.
const throwApiError = async (res: Response): Promise<never> => {
  const text = await res.text().catch(() => "");
  let message: string | undefined;
  try {
    message = JSON.parse(text)?.message;
  } catch {
    // not JSON
  }
  const friendly =
    message ??
    (res.status >= 500 ? "Database error" : `Request failed (${res.status})`);
  const detail =
    !message && errorDetail.show
      ? ` (${res.status}${text.trim() ? `: ${text.trim().slice(0, 300)}` : ""})`
      : "";
  throw new ApiError(friendly + detail, res.status);
};

export const fetcherGet = async (url: string) => {
  const res = await fetch(url);
  // Throw on non-2xx so SWR sets `error` (and retries) instead of handing the
  // error body back as `data`. Without this, a transient API failure (e.g. a
  // wedged DB pool → 500, or a 404 for a removed volunteer) got destructured
  // as if it were a real payload and white-screened the page. Callers already
  // guard with `if (error) return <ErrorPage/>`.
  if (!res.ok) {
    await throwApiError(res);
  }
  return res.json();
};

// #907: setup edits pass `draft: { label, before }` and are saved to Drafts
// instead of sent (before = the body as loaded, for the diff); a FormEditor
// publishes them with publishDraft.
export const DRAFT_SAVED = "saved as a draft. Publish it from Drafts.";

export const fetcherTrigger = async (
  url: string,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  { arg }: { arg: any }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
): Promise<any> => {
  if (arg.draft) {
    return fetcherTrigger("/api/drafts", {
      arg: {
        body: {
          after: arg.body ?? null,
          before: arg.draft.before ?? null,
          label: arg.draft.label,
          method: arg.method,
          path: url,
        },
        method: "POST",
      },
    });
  }
  const res = await fetch(url, {
    method: arg.method,
    body: JSON.stringify(arg.body),
  });
  // Mirror fetcherGet: throw on non-2xx so callers' catch/toast fires instead of
  // treating an error body as success. Without this a blocked write (e.g. a 423
  // in read-only mode, or a 500) resolved silently and the caller ran its
  // success path — dialog says "updated" while the DB was untouched.
  if (!res.ok) {
    await throwApiError(res);
  }
  return res.json();
};

// replay a draft as the publisher (the route's own checks + emails run),
// then drop it
export const publishDraft = async (draft: {
  after: unknown;
  id: number;
  method: string;
  path: string;
}) => {
  const res = await fetch(draft.path, {
    body: draft.after === null ? undefined : JSON.stringify(draft.after),
    headers: { [PUBLISH_HEADER]: "1" },
    method: draft.method,
  });
  if (!res.ok) {
    await throwApiError(res);
  }
  await fetcherTrigger(`/api/drafts?id=${draft.id}`, {
    arg: { method: "DELETE" },
  });
};
