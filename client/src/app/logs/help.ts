import { routeHelp } from "@/components/help/pageHelp";

export const help = routeHelp({
  audience: "admin",
  title: "Logs",
  purpose: "What happened in the app. Times are Pacific.",
  who: "Admins.",
  how: {
    Access: "Every request, kept for 2 months.",
    Telemetry: "Errors and slow responses, kept for 1 month.",
    "Change history":
      "Every version of a record. Revert to this saves the old values again as a new version.",
  },
});
