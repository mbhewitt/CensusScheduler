"use client";

import { usePathname } from "next/navigation";

import { findRoute } from "@/components/help/findRoute";
import { HelpButton } from "@/components/help/HelpButton";
import { PAGE_HELP } from "@/components/help/pages";

// The "?" in the top bar: help for the page you are on (#440).
export const PageHelp = () => {
  const route = findRoute(usePathname() ?? "", Object.keys(PAGE_HELP));
  const help = route ? PAGE_HELP[route] : undefined;
  // a page with its own "?" in its banner does not get a second one
  if (!help || help.ownButton) return null;
  return (
    <HelpButton
      help={help}
      label="Help for this page"
      sx={{ color: "common.white", flexShrink: 0 }}
    />
  );
};
