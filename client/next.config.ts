import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // pdf-lib / pdfjs-dist / formidable are used only server-side (SAP upload +
  // split). Keep them out of the bundler so pdfjs's ESM worker/eval and
  // formidable's native bits load from node_modules at runtime intact.
  serverExternalPackages: ["pdfjs-dist", "pdf-lib", "formidable", "sharp"],
  async headers() {
    return [
      {
        // Force browsers to revalidate HTML documents so a deploy/revert
        // actually reaches users instead of getting stuck behind a stale
        // cached page (#488 — this bit us hard on 2026-07-06). Matches page
        // routes only: NOT /_next/* (hashed static assets keep their built-in
        // immutable caching), NOT /api/*, and NOT anything with a file
        // extension (.js/.css/.png/etc.). must-revalidate + no-cache means the
        // browser may keep a copy but must check it's current on each load.
        source: "/((?!_next/|api/|.*\\.).*)",
        headers: [
          {
            key: "Cache-Control",
            value: "no-cache, must-revalidate",
          },
        ],
      },
      {
        // Serve the hosted Census survey-reminder .ics files (#589) with
        // the exact headers calendar apps expect: text/calendar + download.
        // The files are static (public/census-reminders/*.ics) so byte content
        // — CRLF line endings and iCalendar line folding — is preserved as-is.
        source: "/census-reminders/:file(.+\\.ics)",
        headers: [
          { key: "Content-Type", value: "text/calendar; charset=utf-8" },
          { key: "Content-Disposition", value: "attachment" },
        ],
      },
    ];
  },
  async rewrites() {
    return {
      // the reminder .ics files go through an API route so their survey link
      // is the published one (#795 4c); before the public/ file would win
      beforeFiles: [
        {
          destination: "/api/census-reminders/:file",
          source: "/census-reminders/:file(.+\\.ics)",
        },
      ],
    };
  },
  async redirects() {
    return [
      {
        // the agreement is a yearly form now, on the person's checklist
        source: "/roles/behavioral-standards/:shiftboardId",
        destination: "/volunteers/:shiftboardId/info",
        permanent: false,
      },
      {
        // last year's reminder links (newsletters): this year's page
        source: "/census-reminders/2026-:file",
        destination: "/census-survey-reminders",
        permanent: false,
      },
      {
        source: "/reports/2025",
        destination: "/reports/2025/index.html",
        permanent: true,
      },
      {
        source: "/reports/2024",
        destination: "/reports/2024/index.html",
        permanent: true,
      },
      {
        source: "/reports/2023",
        destination: "/reports/2023/index.html",
        permanent: true,
      },
      {
        source: "/reports/2013-2022",
        destination: "/reports/2013-2022/index.html",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
