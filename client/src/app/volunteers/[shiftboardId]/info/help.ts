import { helpChecklistPage } from "@/components/help/helpContent";
import type { IRouteHelp } from "@/components/help/pageHelp";

// this page keeps its own "?" in its banner; the manual prints the same text
export const help: IRouteHelp = {
  ...helpChecklistPage,
  audience: "volunteer",
  ownButton: true,
};
