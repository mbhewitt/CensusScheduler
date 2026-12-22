import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
} from "@mui/material";
import { type FormEvent, useEffect, useState } from "react";

import { useUnsavedChangesWarning } from "@/hooks/useUnsavedChangesWarning";

// UX-08: typed work isn't lost to a stray tap. Once something in a dialog has
// been typed (or a radio button picked, like a review rating), an outside tap,
// Escape or the X asks first. Cancel and Save call the dialog's own close and
// don't ask.
// Asked in the page, not with window.confirm: that would stop the timers, and
// with them the shared tablet's 5-minute sign-out.
// ponytail: typing and then undoing it still counts as unsaved.
export const useGuardedClose = (isOpen: boolean, close: () => void) => {
  const [isDirty, setIsDirty] = useState(false);
  const [isAsking, setIsAsking] = useState(false);
  useEffect(() => {
    if (!isOpen) {
      setIsDirty(false);
      setIsAsking(false);
    }
  }, [isOpen]);
  useUnsavedChangesWarning(isOpen && isDirty);

  return {
    // for edits that raise no input event (the data entry number keys)
    markDirty: () => setIsDirty(true),
    onClose: () => (isDirty ? setIsAsking(true) : close()),
    // for the DialogContent. A lone tick box (an "I understand") isn't work.
    onInput: (event: FormEvent) => {
      if ((event.target as HTMLInputElement).type !== "checkbox") {
        setIsDirty(true);
      }
    },
    prompt: (
      <Dialog onClose={() => setIsAsking(false)} open={isOpen && isAsking}>
        <DialogTitle>Close without saving?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            What you typed here will be lost.
          </DialogContentText>
          {/* inside the content: the theme gives actions no padding */}
          <DialogActions>
            <Button onClick={() => setIsAsking(false)} variant="outlined">
              Keep editing
            </Button>
            <Button
              onClick={() => {
                setIsAsking(false);
                setIsDirty(false);
                close();
              }}
              variant="contained"
            >
              Discard
            </Button>
          </DialogActions>
        </DialogContent>
      </Dialog>
    ),
  };
};
