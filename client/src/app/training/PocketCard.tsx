"use client";

import { Print as PrintIcon } from "@mui/icons-material";
import { Box, Button, GlobalStyles, Typography } from "@mui/material";
import { useEffect } from "react";

import { EditableContent } from "@/components/content/EditableContent";

// While the card is open, printing prints only it: everything that isn't the
// card, inside it or around it goes.
const PRINT = `@media print {
  body:has(.pocket-card[open]) :not(:has(.pocket-card)):not(.pocket-card):not(.pocket-card *) { display: none !important; }
  body:has(.pocket-card[open]) * { background: none !important; box-shadow: none !important; color: #000 !important; min-height: 0 !important; }
  .pocket-card[open] { border: 0 !important; margin: 0 !important; padding: 0 !important; }
  .pocket-card summary, .pocket-card button { display: none !important; }
  .pocket-card p, .pocket-card li { font-size: 9.5pt !important; line-height: 1.3 !important; margin: 0 0 2pt !important; }
  .pocket-card h3 { font-size: 11pt !important; margin: 6pt 0 3pt !important; }
  @page { margin: 10mm; }
}`;

// One-page job aid for a course. A native <details>, so it opens with no
// scripts, which matters for the saved offline copy (public/sw.js).
export const PocketCard = ({
  html,
  slug,
  title,
}: {
  html: string;
  slug: string;
  title: string;
}) => {
  // ask the service worker to keep a copy of this page, so the card can be read
  // with no connection. Training needs sign-in off-playa (#992), so the request
  // carries the cookie; the page's HTML is the same for everyone.
  useEffect(() => {
    const worker = navigator.serviceWorker;
    if (!worker) return;
    const keep = () => void fetch(window.location.pathname).catch(() => {});
    if (worker.controller) keep();
    else worker.addEventListener("controllerchange", keep, { once: true });
    return () => worker.removeEventListener("controllerchange", keep);
  }, []);

  return (
    <Box
      className="pocket-card"
      component="details"
      sx={{
        bgcolor: "background.paper",
        border: 1,
        borderColor: "divider",
        borderRadius: 1,
        mb: 4,
        p: 2,
      }}
    >
      <GlobalStyles styles={PRINT} />
      <Box component="summary" sx={{ cursor: "pointer", fontWeight: 700 }}>
        Pocket card: the key points on one page
      </Box>
      <Button
        onClick={() => window.print()}
        startIcon={<PrintIcon />}
        sx={{ my: 1 }}
        variant="outlined"
      >
        Print the card
      </Button>
      <Typography component="h2" variant="h6">
        {title}
      </Typography>
      <EditableContent fallbackHtml={html} slug={`training.${slug}.card`} />
    </Box>
  );
};
