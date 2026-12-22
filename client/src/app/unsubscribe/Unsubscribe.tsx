"use client";

import { Button, Container, Stack, Typography } from "@mui/material";
import Link from "next/link";
import { useSnackbar } from "notistack";
import { useContext, useState } from "react";
import useSWRMutation from "swr/mutation";

import { Loading } from "@/components/general/Loading";
import { SnackbarText } from "@/components/general/SnackbarText";
import type { IReqToggleEmailUnsubscribed } from "@/components/types/volunteer-info";
import {
  ROLE_EMAIL_UNSUBSCRIBED_ID,
  SESSION_ROLE_ITEM_ADD,
} from "@/constants";
import { SessionContext } from "@/state/session/context";
import { fetcherTrigger } from "@/utils/fetcher";

// Email-footer "Click here to unsubscribe" target. AuthGate on the page
// wrapper forces sign-in first (with /sign-in?returnTo=/unsubscribe), so this
// mounts with the signed-in person. Nothing changes until they press the
// button (#1063): a link scanner, a stray tap or a shared tablet signed in as
// someone else must not stop anyone's email.
export const Unsubscribe = () => {
  const {
    sessionDispatch,
    sessionState: {
      user: { email, playaName, shiftboardId, worldName },
    },
  } = useContext(SessionContext);

  const { isMutating, trigger } = useSWRMutation(
    shiftboardId
      ? `/api/volunteers/${shiftboardId}/info/email-preference`
      : null,
    fetcherTrigger
  );
  const { enqueueSnackbar } = useSnackbar();
  const [isDone, setIsDone] = useState(false);

  if (!shiftboardId) {
    return (
      <Container maxWidth="sm" sx={{ py: 4 }}>
        <Loading />
      </Container>
    );
  }

  const stop = async () => {
    try {
      const body: IReqToggleEmailUnsubscribed = { unsubscribed: true };
      await trigger({ body, method: "POST" });
      sessionDispatch({
        type: SESSION_ROLE_ITEM_ADD,
        payload: { id: ROLE_EMAIL_UNSUBSCRIBED_ID, name: "EmailUnsubscribed" },
      });
      setIsDone(true);
    } catch (e) {
      if (e instanceof Error) {
        enqueueSnackbar(
          <SnackbarText>
            <strong>{e.message}</strong>
          </SnackbarText>,
          { persist: true, variant: "error" }
        );
      }
    }
  };

  const settings = `/volunteers/${shiftboardId}/info#settings`;
  return (
    <Container component="main" maxWidth="sm" sx={{ py: 4 }}>
      <Stack alignItems="flex-start" spacing={2}>
        <Typography component="h1" variant="h5">
          {isDone ? "Census emails are stopped" : "Stop Census emails?"}
        </Typography>
        <Typography>
          {playaName || worldName}
          {email && ` (${email})`}
        </Typography>
        {isDone ? (
          <>
            <Typography>
              You can turn them back on from your info page at any time.
            </Typography>
            <Button component={Link} href={settings} variant="outlined">
              Go to your settings
            </Button>
          </>
        ) : (
          <>
            <Typography>
              This stops shift emails and calendar invites (when you are
              assigned to a shift, removed from one, or a shift is canceled) and
              other Census announcements. An email you ask for yourself, such as
              a link sent from a tablet, is still sent.
            </Typography>
            <Button disabled={isMutating} onClick={stop} variant="contained">
              Stop Census emails
            </Button>
            <Button component={Link} href={settings}>
              Keep getting them
            </Button>
          </>
        )}
      </Stack>
    </Container>
  );
};
