import { Close as CloseIcon } from "@mui/icons-material";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  Stack,
} from "@mui/material";
import { ReactNode } from "react";

import { useGuardedClose } from "@/components/general/useGuardedClose";

interface IDialogContainerProps {
  children: ReactNode;
  handleDialogClose: () => void;
  isDialogOpen: boolean;
  text: string;
}

export const DialogContainer = ({
  children,
  handleDialogClose,
  isDialogOpen,
  text,
}: IDialogContainerProps) => {
  // other hooks
  // ------------------------------------------------------------
  const guard = useGuardedClose(isDialogOpen, handleDialogClose);

  // render
  // ------------------------------------------------------------
  return (
    <>
      <Dialog fullWidth onClose={guard.onClose} open={isDialogOpen}>
        <Stack
          alignItems="flex-start"
          justifyContent="space-between"
          direction="row"
        >
          <DialogTitle>{text}</DialogTitle>
          <IconButton aria-label="Close" onClick={guard.onClose} sx={{ m: 1 }}>
            <CloseIcon />
          </IconButton>
        </Stack>
        <DialogContent onInput={guard.onInput}>{children}</DialogContent>
      </Dialog>
      {guard.prompt}
    </>
  );
};
