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
  // the dialog keeps what's typed server-side, so closing loses nothing
  keepsDraft?: boolean;
  text: string;
}

export const DialogContainer = ({
  children,
  handleDialogClose,
  isDialogOpen,
  keepsDraft,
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
        <DialogContent onInput={keepsDraft ? undefined : guard.onInput}>
          {children}
        </DialogContent>
      </Dialog>
      {guard.prompt}
    </>
  );
};
