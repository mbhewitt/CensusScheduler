// Text typed but not saved yet, for its author only (every key holds the
// author's id). Memory only: the tablet is shared, so it never goes into
// browser storage. It survives a closed dialog and the timed sign-out, which
// does not reload the page. A reload loses it, so the browser asks first.
export const unsentText = new Map<string, unknown>();

if (typeof window !== "undefined") {
  window.addEventListener("beforeunload", (event) => {
    if (unsentText.size) event.preventDefault();
  });
}
