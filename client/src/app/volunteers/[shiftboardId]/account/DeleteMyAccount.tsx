"use client";

import { Box, Button, Card, CardContent, Typography } from "@mui/material";
import { useRouter } from "next/navigation";
import { useSnackbar } from "notistack";
import { useContext, useState } from "react";
import useSWRMutation from "swr/mutation";

import { DeleteAccountDialog } from "@/app/volunteers/[shiftboardId]/account/DeleteAccountDialog";
import { SnackbarText } from "@/components/general/SnackbarText";
import { useIsOnPlaya } from "@/hooks/useIsOnPlaya";
import { DeveloperModeContext } from "@/state/developer-mode/context";
import { SessionContext } from "@/state/session/context";
import { fetcherTrigger } from "@/utils/fetcher";
import { signOut } from "@/utils/signOut";

// #209: delete your own account, at once. Off playa only: the server refuses
// it from a shared tablet too.
export const DeleteMyAccount = () => {
  const { developerModeDispatch } = useContext(DeveloperModeContext);
  const {
    sessionDispatch,
    sessionState: {
      user: { playaName, shiftboardId, worldName },
    },
  } = useContext(SessionContext);
  const isOnPlaya = useIsOnPlaya();
  const router = useRouter();
  const { enqueueSnackbar } = useSnackbar();
  const [isOpen, setIsOpen] = useState(false);
  const { isMutating, trigger } = useSWRMutation(
    `/api/volunteers/${shiftboardId}/account`,
    fetcherTrigger
  );

  const handleDelete = async () => {
    try {
      await trigger({ body: { confirm: "DELETE" }, method: "DELETE" });
    } catch (error) {
      if (error instanceof Error) {
        enqueueSnackbar(
          <SnackbarText>
            <strong>{error.message}</strong>
          </SnackbarText>,
          { persist: true, variant: "error" }
        );
      }
      return;
    }
    signOut(
      developerModeDispatch,
      enqueueSnackbar,
      true,
      playaName,
      router,
      sessionDispatch,
      worldName
    );
  };

  // unknown until the device check answers
  if (isOnPlaya === undefined) return null;

  return (
    <Box component="section" sx={{ mt: 3 }}>
      <Typography component="h2" variant="h4" sx={{ mb: 2 }}>
        Delete account
      </Typography>
      <Card>
        <CardContent>
          {isOnPlaya ? (
            <Typography color="text.secondary" variant="body2">
              You can delete your account from your own device when you are off
              playa, not from a shared tablet.
            </Typography>
          ) : (
            <>
              <Typography color="text.secondary" sx={{ mb: 2 }} variant="body2">
                Erase your account and personal information from this app, right
                away. This cannot be undone. If you sign in again later, you
                start with a new, empty account.
              </Typography>
              <Button
                color="error"
                onClick={() => setIsOpen(true)}
                type="button"
                variant="outlined"
              >
                Delete my account
              </Button>
              <DeleteAccountDialog
                isBusy={isMutating}
                isOpen={isOpen}
                onClose={() => setIsOpen(false)}
                onConfirm={handleDelete}
                title="Delete your account?"
              />
            </>
          )}
        </CardContent>
      </Card>
    </Box>
  );
};
