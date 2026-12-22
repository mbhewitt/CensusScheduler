"use client";

import {
  ExpandMore as ExpandMoreIcon,
  Print as PrintIcon,
} from "@mui/icons-material";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Button,
  Typography,
} from "@mui/material";
import { useState } from "react";

import { helpProfile, helpSettings } from "@/components/help/helpContent";
import { HelpSections } from "@/components/help/HelpSections";
import type { HelpAudience, IRouteHelp } from "@/components/help/pageHelp";
import { PAGE_HELP } from "@/components/help/pages";

const PARTS: { audience: HelpAudience; title: string }[] = [
  { audience: "volunteer", title: "Volunteer help" },
  { audience: "lead", title: "Shift lead help" },
  { audience: "admin", title: "Admin help" },
];

// the two pop-ups in the account menu have no page of their own
const PAGES: [string, IRouteHelp][] = [
  ...Object.entries(PAGE_HELP),
  ...[helpProfile, helpSettings].map((help): [string, IRouteHelp] => [
    help.title,
    { ...help, audience: "volunteer" },
  ]),
];

const Page = ({ help }: { help: IRouteHelp }) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <Accordion
      disableGutters
      expanded={isOpen}
      onChange={(_, open) => setIsOpen(open)}
    >
      <AccordionSummary expandIcon={<ExpandMoreIcon />}>
        <Typography sx={{ fontWeight: 700 }}>{help.title}</Typography>
      </AccordionSummary>
      <AccordionDetails>
        <HelpSections editable={isOpen} help={help} />
      </AccordionDetails>
    </Accordion>
  );
};

// #440: every page's help in one place; it prints as a manual, closed parts
// included.
export const Manual = ({ showAdmin }: { showAdmin: boolean }) => (
  <Box
    className="help-manual"
    sx={{
      mb: 4,
      "@media print": {
        "& .MuiAccordionSummary-expandIconWrapper": { display: "none" },
        "& .MuiPaper-root": { boxShadow: "none" },
      },
    }}
  >
    <Button
      onClick={() => window.print()}
      startIcon={<PrintIcon />}
      sx={{ mb: 2 }}
      variant="outlined"
    >
      Print the whole manual
    </Button>
    {PARTS.filter(({ audience }) => showAdmin || audience !== "admin").map(
      ({ audience, title }) => (
        <Box component="section" key={audience} sx={{ mb: 3 }}>
          <Typography component="h2" sx={{ mb: 1 }} variant="h5">
            {title}
          </Typography>
          {PAGES.filter(([, help]) => help.audience === audience).map(
            ([route, help]) => (
              <Page help={help} key={route} />
            )
          )}
        </Box>
      )
    )}
  </Box>
);
