import {
  Close as CloseIcon,
  HelpOutline as HelpOutlineIcon,
} from "@mui/icons-material";
import {
  Box,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  SxProps,
  Theme,
} from "@mui/material";
import { useState } from "react";

import { EditableContent } from "@/components/content/EditableContent";
import type { IHelpPage, IHelpSection } from "@/components/help/helpContent";

interface IHelpButtonProps {
  help: IHelpPage;
  sx?: SxProps<Theme>;
}

const esc = (t: string) =>
  t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const slugify = (t: string) =>
  t
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
// The built-in help text as HTML: the starting point for the editor (#795).
const sectionHtml = ({ heading, intro, items }: IHelpSection) =>
  `<h3>${esc(heading)}</h3>${intro ? `<p>${esc(intro)}</p>` : ""}${items
    .map(
      ({ name, text }) => `<p><strong>${esc(name)}</strong>: ${esc(text)}</p>`
    )
    .join("")}`;

// "?" in a page's or pop-up's top-right corner: opens a pop-up naming and
// explaining every section, field, link and button on it (Chipper, #814).
export const HelpButton = ({ help, sx }: IHelpButtonProps) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <IconButton
        aria-label={`Help: ${help.title}`}
        onClick={() => setIsOpen(true)}
        sx={sx}
      >
        <HelpOutlineIcon />
      </IconButton>
      <Dialog
        fullWidth
        maxWidth="md"
        onClose={() => setIsOpen(false)}
        open={isOpen}
        scroll="paper"
      >
        <DialogTitle sx={{ pr: 6 }}>Help: {help.title}</DialogTitle>
        <IconButton
          aria-label="Close help"
          onClick={() => setIsOpen(false)}
          sx={{ position: "absolute", right: 8, top: 8 }}
        >
          <CloseIcon />
        </IconButton>
        <DialogContent dividers>
          {help.sections.map((section) => (
            <Box component="section" key={section.heading} sx={{ mb: 3 }}>
              <EditableContent
                fallbackHtml={sectionHtml(section)}
                slug={`help.${slugify(help.title)}.${slugify(section.heading)}`}
              />
            </Box>
          ))}
        </DialogContent>
      </Dialog>
    </>
  );
};
