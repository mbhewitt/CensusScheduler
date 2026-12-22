import {
  Close as CloseIcon,
  HelpOutline as HelpOutlineIcon,
} from "@mui/icons-material";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  SxProps,
  Theme,
} from "@mui/material";
import { useState } from "react";

import type { IHelpPage } from "@/components/help/helpContent";
import { HelpSections } from "@/components/help/HelpSections";

interface IHelpButtonProps {
  help: IHelpPage;
  // the button's accessible name, when "Help: <title>" would repeat the page's
  label?: string;
  sx?: SxProps<Theme>;
}

// "?" in a page's or pop-up's top-right corner: opens a pop-up naming and
// explaining every section, field, link and button on it (Chipper, #814).
export const HelpButton = ({ help, label, sx }: IHelpButtonProps) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <IconButton
        aria-label={label ?? `Help: ${help.title}`}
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
          <HelpSections help={help} />
        </DialogContent>
      </Dialog>
    </>
  );
};
