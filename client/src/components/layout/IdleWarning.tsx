"use client";

import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
} from "@mui/material";
import { useState } from "react";
import { useIdleTimer } from "react-idle-timer";

import { hasUnsavedChanges } from "@/hooks/useUnsavedChangesWarning";

const NOTICE_MS = 60_000;

// UX-08: a minute's notice before the idle sign-out, only while something typed
// is unsaved. A touch or key is activity: it restarts the sign-out clock (in
// Header) and closes this.
export const IdleWarning = ({
  disabled,
  timeoutMs,
}: {
  disabled: boolean;
  timeoutMs: number;
}) => {
  const [isOpen, setIsOpen] = useState(false);
  useIdleTimer({
    disabled,
    onActive: () => setIsOpen(false),
    onIdle: () => setIsOpen(hasUnsavedChanges()),
    timeout: timeoutMs - NOTICE_MS,
  });

  return (
    // takes no focus: the idle timer counts a focus change as activity, and
    // this must not postpone the sign-out it warns about
    <Dialog
      disableAutoFocus
      disableEnforceFocus
      disableRestoreFocus
      open={isOpen}
      slotProps={{ paper: { role: "alertdialog" } }}
    >
      <DialogTitle>Still there?</DialogTitle>
      <DialogContent>
        <DialogContentText>
          You&apos;ll be signed out in a minute, and what you typed will be
          lost.
        </DialogContentText>
        {/* inside the content: the theme gives actions no padding */}
        <DialogActions>
          <Button onClick={() => setIsOpen(false)} variant="contained">
            Stay signed in
          </Button>
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
};
