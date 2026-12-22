import { Close as CloseIcon } from "@mui/icons-material";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  Stack,
} from "@mui/material";
import { ReactNode } from "react";

import { HelpButton, type IHelpSubject } from "@/components/help/HelpButton";

interface IDialogContainerProps {
  children: ReactNode;
  handleDialogClose: () => void;
  isDialogOpen: boolean;
  text: string;
  // #440: the help topic's key for this dialog ("dialog:<help>"), and the
  // person chosen in it when it can change someone else's record
  help?: string;
  subject?: null | IHelpSubject;
}

export const DialogContainer = ({
  children,
  handleDialogClose,
  isDialogOpen,
  text,
  help,
  subject,
}: IDialogContainerProps) => {
  // render
  // ------------------------------------------------------------
  return (
    <Dialog fullWidth onClose={handleDialogClose} open={isDialogOpen}>
      <Stack
        alignItems="flex-start"
        justifyContent="space-between"
        direction="row"
      >
        <DialogTitle sx={{ flex: 1, minWidth: 0 }}>{text}</DialogTitle>
        <Stack direction="row" sx={{ m: 1 }}>
          <HelpButton dialog={help} subject={subject} />
          <IconButton aria-label="Close" onClick={handleDialogClose}>
            <CloseIcon />
          </IconButton>
        </Stack>
      </Stack>
      <DialogContent>{children}</DialogContent>
    </Dialog>
  );
};
