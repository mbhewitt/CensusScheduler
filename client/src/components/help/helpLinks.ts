import { useRouter } from "next/navigation";
import { MouseEvent, useCallback } from "react";

// Where the reader was when a help link took them away (this tab only)
export const HELP_PLACE_KEY = "censusHelpPlace";
export const HELP_PLACE_EVENT = "census-help-place";

export const rememberPlace = () => {
  try {
    sessionStorage.setItem(
      HELP_PLACE_KEY,
      window.location.pathname + window.location.search
    );
  } catch {
    /* storage off: the browser's Back button still works */
  }
  window.dispatchEvent(new Event(HELP_PLACE_EVENT));
};
export const forgetPlace = () => {
  try {
    sessionStorage.removeItem(HELP_PLACE_KEY);
  } catch {
    /* nothing to forget */
  }
  window.dispatchEvent(new Event(HELP_PLACE_EVENT));
};

// Click handler for a box of help text. "Read about this" links go to
// `read`; "open this screen" links remember the place first. Neither one
// submits or changes anything.
export const useHelpLinks = ({
  leaving,
  read,
}: {
  // may we leave the screen? (asks first when something typed would be lost)
  leaving?: () => boolean;
  read: (topicId: string) => void;
}) => {
  const router = useRouter();
  return useCallback(
    (event: MouseEvent<HTMLElement>) => {
      const link = (event.target as HTMLElement).closest("a");
      const href = link?.getAttribute("href");
      // new tab, modified click and outside links behave as usual
      if (!href || link?.target === "_blank") return;
      // a link in the text being edited is for the editor, not a way out
      if (link?.closest('[contenteditable="true"]')) return;
      if (event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (!href.startsWith("/") && !href.startsWith("#")) return;
      event.preventDefault();
      event.stopPropagation();
      if (href.startsWith("/help#")) {
        read(href.slice("/help#".length));
        return;
      }
      if (leaving && !leaving()) return;
      // "#profile" / "#settings" are pop-ups over this same page
      if (href.startsWith("#")) {
        window.location.hash = href;
        return;
      }
      rememberPlace();
      router.push(href);
    },
    [leaving, read, router]
  );
};
