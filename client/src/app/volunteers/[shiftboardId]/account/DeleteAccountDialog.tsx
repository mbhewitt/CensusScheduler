"use client";

import { Button, DialogActions, TextField, Typography } from "@mui/material";
import { useState } from "react";

import { DialogContainer } from "@/components/general/DialogContainer";

interface IDeleteAccountDialogProps {
  isBusy: boolean;
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
}

// #209: says what erasing does (lib/eraseVolunteer.ts) and asks for DELETE to
// be typed. Keep the text in step with that file.
export const DeleteAccountDialog = ({
  isBusy,
  isOpen,
  onClose,
  onConfirm,
  title,
}: IDeleteAccountDialogProps) => {
  const [typed, setTyped] = useState("");
  const close = () => {
    setTyped("");
    onClose();
  };

  return (
    <DialogContainer
      handleDialogClose={close}
      isDialogOpen={isOpen}
      text={title}
    >
      <Typography sx={{ mb: 2 }}>
        <strong>This cannot be undone.</strong> It permanently erases the name,
        email, passcode, profile, roles, form answers, photos and the shift
        signups that have not happened yet.
      </Typography>
      <Typography sx={{ mb: 2 }}>
        Shifts already worked stay in our records without a name, so the counts
        stay right.
      </Typography>
      <Typography sx={{ mb: 2 }}>
        Records outside this app, such as Shiftboard, mailing lists and Discord,
        are not changed. The volunteer coordinators can help with those.
      </Typography>
      <TextField
        autoComplete="off"
        fullWidth
        label="Type DELETE to confirm"
        onChange={(e) => setTyped(e.target.value)}
        value={typed}
      />
      <DialogActions sx={{ px: 0, pt: 2 }}>
        <Button onClick={close} type="button" variant="outlined">
          Keep account
        </Button>
        <Button
          color="error"
          disabled={typed !== "DELETE" || isBusy}
          onClick={onConfirm}
          type="button"
          variant="contained"
        >
          Delete permanently
        </Button>
      </DialogActions>
    </DialogContainer>
  );
};
