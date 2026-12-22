import { useEffect } from "react";

// Warn before losing unsaved form edits (#107): full unload/refresh/close via
// `beforeunload`, and in-app navigation via a capture-phase click listener on
// internal links (App Router navigation never fires `beforeunload`).
// Browser back/forward is covered only by the unload prompt, not here.

// how many things on screen hold unsaved work, for the idle sign-out notice
let dirtyCount = 0;
export const hasUnsavedChanges = () => dirtyCount > 0;

export const useUnsavedChangesWarning = (isDirty: boolean) => {
  useEffect(() => {
    if (!isDirty) return;
    dirtyCount += 1;
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a");
      if (
        !a ||
        a.target === "_blank" ||
        a.hasAttribute("download") ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        a.origin !== window.location.origin ||
        (a.pathname === window.location.pathname &&
          a.search === window.location.search)
      ) {
        return;
      }
      if (
        !window.confirm(
          "You have unsaved changes. Leave this page and lose them?"
        )
      ) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      dirtyCount -= 1;
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [isDirty]);
};
