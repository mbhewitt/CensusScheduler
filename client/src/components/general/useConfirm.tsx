import { Close as CloseIcon } from "@mui/icons-material";
import {
  Button,
  CircularProgress,
  DialogActions,
  DialogContentText,
} from "@mui/material";
import { ReactNode, useState } from "react";

import { DialogContainer } from "@/components/general/DialogContainer";

interface IConfirmAsk {
  // plain words: what will happen, who is emailed, what is removed
  body: ReactNode;
  confirmLabel: string;
  onConfirm: () => Promise<unknown> | unknown;
  title: string;
}

// The "are you sure?" before an action that can't be quietly undone, laid out
// like the remove dialogs. `confirm(ask)` opens it; render `confirmDialog`.
export const useConfirm = () => {
  const [ask, setAsk] = useState<IConfirmAsk | null>(null);
  // separate from `ask`, so the words stay put while the dialog fades out
  const [isOpen, setIsOpen] = useState(false);
  const [isBusy, setIsBusy] = useState(false);

  const confirm = (next: IConfirmAsk) => {
    setAsk(next);
    setIsOpen(true);
  };
  const close = () => setIsOpen(false);
  const run = async () => {
    setIsBusy(true);
    try {
      await ask?.onConfirm();
    } finally {
      setIsBusy(false);
      close();
    }
  };

  const confirmDialog = (
    <DialogContainer
      handleDialogClose={close}
      isDialogOpen={isOpen}
      text={ask?.title ?? ""}
    >
      <DialogContentText component="div">{ask?.body}</DialogContentText>
      <DialogActions>
        <Button
          disabled={isBusy}
          onClick={close}
          startIcon={<CloseIcon />}
          type="button"
          variant="outlined"
        >
          Cancel
        </Button>
        <Button
          disabled={isBusy}
          onClick={run}
          startIcon={isBusy ? <CircularProgress size="1rem" /> : undefined}
          type="button"
          variant="contained"
        >
          {ask?.confirmLabel}
        </Button>
      </DialogActions>
    </DialogContainer>
  );

  return { confirm, confirmDialog };
};
