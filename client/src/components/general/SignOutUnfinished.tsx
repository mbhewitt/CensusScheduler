import {
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
  Typography,
} from "@mui/material";

import { endServerSession, useSignOutStatus } from "@/utils/signOutStatus";

// Covers the whole screen from the moment of signing out until the server has
// ended the session. No close button: retrying is the only way past it.
export const SignOutUnfinished = () => {
  const status = useSignOutStatus();
  if (!status) return null;
  const isSending = status === "sending";

  const retry = async () => {
    // a full load: nothing of the last person stays in memory
    if (await endServerSession()) window.location.assign("/sign-in");
  };

  return (
    <Dialog aria-labelledby="sign-out-title" fullScreen open>
      <DialogTitle id="sign-out-title">
        {isSending ? "Signing out…" : "Sign-out did not finish"}
      </DialogTitle>
      <DialogContent>
        {!isSending && (
          <Typography>
            The server did not answer, so you may still be signed in on this
            device. Check the connection and try again before anyone else uses
            it.
          </Typography>
        )}
        {/* under the text: a snackbar at the foot of a phone would cover it */}
        <Button
          disabled={isSending}
          onClick={retry}
          sx={{ mt: 3 }}
          variant="contained"
        >
          Try again
        </Button>
      </DialogContent>
    </Dialog>
  );
};
