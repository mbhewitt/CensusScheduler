"use client";

import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Stack,
  Typography,
} from "@mui/material";
import { useRouter } from "next/navigation";
import { useSnackbar } from "notistack";
import { useState } from "react";
import useSWR from "swr";
import useSWRMutation from "swr/mutation";

import { DeleteAccountDialog } from "@/app/volunteers/[shiftboardId]/account/DeleteAccountDialog";
import { SnackbarText } from "@/components/general/SnackbarText";
import { fetcherGet, fetcherTrigger } from "@/utils/fetcher";

interface IAccountDeletionProps {
  isSelfView: boolean;
  playaName: string;
  shiftboardId: number;
}

// #209: ask for your account to be deleted (self), or carry that out (Admin,
// on the volunteer's page).
export const AccountDeletion = ({
  isSelfView,
  playaName,
  shiftboardId,
}: IAccountDeletionProps) => {
  const url = `/api/volunteers/${shiftboardId}/account-deletion`;
  const { data } = useSWR<{ requestedAt: null | string }>(url, fetcherGet);
  const { isMutating, trigger } = useSWRMutation(url, fetcherTrigger);
  const [isOpen, setIsOpen] = useState(false);
  const router = useRouter();
  const { enqueueSnackbar } = useSnackbar();

  const send = async (method: string, body?: object) => {
    try {
      await trigger({ body, method });
      return true;
    } catch (error) {
      if (error instanceof Error) {
        enqueueSnackbar(
          <SnackbarText>
            <strong>{error.message}</strong>
          </SnackbarText>,
          { persist: true, variant: "error" }
        );
      }
      return false;
    }
  };

  const handleDelete = async () => {
    if (!(await send("PATCH", { confirm: "DELETE" }))) return;
    enqueueSnackbar(
      <SnackbarText>
        <strong>The account was deleted</strong>
      </SnackbarText>,
      { variant: "success" }
    );
    router.push("/volunteers");
  };

  if (!data) return null;
  const { requestedAt } = data;
  // an Admin sees nothing until there is something to act on
  if (!isSelfView && !requestedAt) return null;

  return (
    <Box component="section" sx={{ mt: 3 }}>
      <Typography component="h2" variant="h4" sx={{ mb: 2 }}>
        Delete account
      </Typography>
      {isSelfView ? (
        <Card>
          <CardContent>
            <Typography color="text.secondary" sx={{ mb: 2 }} variant="body2">
              {requestedAt
                ? `You asked on ${requestedAt} for your account to be deleted. An admin will confirm it. Until then you can withdraw the request.`
                : "You can ask for your account to be deleted. An admin confirms it, and then your personal information is erased from this app. After that it cannot be undone."}
            </Typography>
            <Button
              color={requestedAt ? "primary" : "error"}
              disabled={isMutating}
              onClick={() => send(requestedAt ? "DELETE" : "POST")}
              type="button"
              variant="outlined"
            >
              {requestedAt ? "Withdraw request" : "Ask to delete my account"}
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Alert severity="warning">
          <Typography sx={{ mb: 1 }} variant="body2">
            {playaName} asked on {requestedAt} for this account to be deleted.
          </Typography>
          <Stack direction="row" flexWrap="wrap" gap={1}>
            <Button
              color="error"
              onClick={() => setIsOpen(true)}
              type="button"
              variant="contained"
            >
              Delete account
            </Button>
            <Button
              disabled={isMutating}
              onClick={() => send("DELETE")}
              type="button"
              variant="outlined"
            >
              Dismiss request
            </Button>
          </Stack>
          <DeleteAccountDialog
            isBusy={isMutating}
            isOpen={isOpen}
            onClose={() => setIsOpen(false)}
            onConfirm={handleDelete}
            title={`Delete the account of ${playaName}?`}
          />
        </Alert>
      )}
    </Box>
  );
};
