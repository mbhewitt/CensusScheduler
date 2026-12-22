"use client";

import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Container,
  Link as MuiLink,
  Typography,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import NextLink from "next/link";
import { useRouter } from "next/navigation";
import { useSnackbar } from "notistack";
import { useContext, useEffect, useRef, useState } from "react";
import useSWR from "swr";
import useSWRMutation from "swr/mutation";

import { Loading } from "@/components/general/Loading";
import { SnackbarText } from "@/components/general/SnackbarText";
import { Hero } from "@/components/layout/Hero";
import type {
  IReqTrainingConfirm,
  IResTrainingConfirmation,
} from "@/components/types/confirm";
import { SESSION_ROLE_ITEM_ADD, SESSION_SIGN_OUT } from "@/constants";
import { SessionContext } from "@/state/session/context";
import { fetcherGet, fetcherTrigger } from "@/utils/fetcher";

type HttpError = Error & { status?: number };

interface ITrainingConfirmationProps {
  code: string;
}

export const TrainingConfirmation = ({ code }: ITrainingConfirmationProps) => {
  // context
  // ------------------------------------------------------------
  const {
    isHydrated,
    sessionDispatch,
    sessionState: {
      settings: { isAuthenticated },
      user: { shiftboardId },
    },
  } = useContext(SessionContext);
  const router = useRouter();

  // #649: without a live session the confirmation used to render an infinite
  // spinner and record NOTHING (no error, no prompt) — silently losing the
  // completion. Instead, send the volunteer to sign-in and return them here so
  // the completion is credited to the right account. Waits for isHydrated:
  // the context's localStorage restore hasn't run on this first render yet.
  const redirectedRef = useRef(false);
  const returnTo = `/training/confirmation/${code}`;
  const goSignIn = () => {
    if (redirectedRef.current) return;
    redirectedRef.current = true;
    router.replace(`/sign-in?returnTo=${encodeURIComponent(returnTo)}`);
  };
  useEffect(() => {
    if (isHydrated && !isAuthenticated) goSignIn();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isHydrated, isAuthenticated]);

  // fetching, mutation, revalidation
  // ------------------------------------------------------------
  const swrKey = shiftboardId
    ? `/api/training/confirmation/${code}?shiftboardId=${shiftboardId}`
    : null;
  const {
    data,
    error,
    mutate,
  }: {
    data: IResTrainingConfirmation | undefined;
    error: HttpError | undefined;
    mutate: (opts?: unknown) => void;
  } = useSWR(swrKey, fetcherGet, { shouldRetryOnError: false });
  const { trigger } = useSWRMutation(
    `/api/training/confirmation/${code}`,
    fetcherTrigger
  );

  // other hooks
  // ------------------------------------------------------------
  const [confirmError, setConfirmError] = useState<HttpError>();
  const theme = useTheme();
  const { enqueueSnackbar } = useSnackbar();

  // Auto-confirm on visit — per @mbhewitt 2026-05-23, visiting the page IS
  // the confirmation, no separate button click. Guarded by a ref so a
  // React-strict-mode double-mount doesn't double-fire (the POST is
  // idempotent on the server side either way, but no need to round-trip
  // twice). Only fires when the GET has loaded and reports
  // alreadyConfirmed:false.
  const autoFiredRef = useRef(false);
  const confirm = async (training: IResTrainingConfirmation["training"]) => {
    setConfirmError(undefined);
    try {
      const body: IReqTrainingConfirm = { shiftboardId };
      await trigger({ method: "POST", body });
      sessionDispatch({
        type: SESSION_ROLE_ITEM_ADD,
        payload: {
          id: training.roleId,
          name: training.roleName,
        },
      });
      enqueueSnackbar(
        <SnackbarText>
          <strong>{training.name}</strong> training confirmed
        </SnackbarText>,
        { variant: "success" }
      );
      mutate();
    } catch (e) {
      setConfirmError(e as HttpError);
    }
  };
  useEffect(() => {
    if (!data) return;
    if (data.alreadyConfirmed) return;
    if (data.quizzesLeft?.length) return;
    if (autoFiredRef.current) return;
    autoFiredRef.current = true;
    confirm(data.training);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  // #973: only a 401 means "sign in". Dropping the stale client session makes
  // the effect above redirect, and sign-in doesn't bounce straight back.
  const failure = confirmError ?? error;
  useEffect(() => {
    if (failure?.status === 401) sessionDispatch({ type: SESSION_SIGN_OUT });
  }, [failure, sessionDispatch]);

  // logic
  // ------------------------------------------------------------
  if (failure && failure.status !== 401) {
    const isBadCode = failure.status === 404;
    return (
      <Container component="main" sx={{ py: 4 }}>
        <Alert severity="error" sx={{ mb: 2 }}>
          {isBadCode
            ? "This training confirmation code isn’t valid."
            : "We couldn’t confirm this training. Check your connection and try again."}
        </Alert>
        {!isBadCode && (
          <Button
            onClick={() => (data ? confirm(data.training) : mutate())}
            sx={{ display: "block", mb: 2 }}
            variant="contained"
          >
            Retry
          </Button>
        )}
        <MuiLink component={NextLink} href={`/volunteers/${shiftboardId}/info`}>
          Back to your volunteer checklist
        </MuiLink>
      </Container>
    );
  }
  if (failure || !data) return <Loading />;

  const { training, volunteer, alreadyConfirmed } = data;

  if (data.quizzesLeft?.length) {
    return (
      <Container component="main" sx={{ py: 4 }}>
        <Typography component="h2" sx={{ mb: 1 }} variant="h5">
          Almost there: pass the quizzes for {training.name} first.
        </Typography>
        <Typography sx={{ mb: 2 }}>
          Still to pass: {data.quizzesLeft.join(", ")}. You can retry as often
          as you like.
        </Typography>
        <MuiLink component={NextLink} href={`/training/${data.course}`}>
          Back to the course
        </MuiLink>
      </Container>
    );
  }

  // render
  // ------------------------------------------------------------
  return (
    <>
      <Hero
        imageStyles={{
          backgroundColor: theme.palette.primary.light,
          backgroundImage: `linear-gradient(${theme.palette.primary.main}, ${theme.palette.secondary.main})`,
        }}
        text="Training confirmation"
      />
      <Container component="main">
        <Box component="section">
          <Card>
            <CardContent>
              <Typography component="h2" sx={{ mb: 1 }} variant="h5">
                {alreadyConfirmed
                  ? `Thank you, ${volunteer.playaName}, for confirming completion of ${training.name} training.`
                  : `Confirming your completion of ${training.name} training…`}
              </Typography>
              {alreadyConfirmed && (
                <>
                  <Typography sx={{ mb: 3 }}>
                    We have marked this training as complete on{" "}
                    <MuiLink
                      component={NextLink}
                      href={`/volunteers/${shiftboardId}/info`}
                    >
                      your volunteer account
                    </MuiLink>
                    .
                  </Typography>
                  <Typography component="h3" sx={{ mb: 1 }} variant="h6">
                    What&rsquo;s next?
                  </Typography>
                  <Typography sx={{ mb: 1 }}>
                    View your existing shifts on your{" "}
                    <MuiLink
                      component={NextLink}
                      href={`/volunteers/${shiftboardId}/info`}
                    >
                      Account page
                    </MuiLink>
                    .
                  </Typography>
                  <Typography sx={{ mb: 2 }}>
                    View available shifts on the{" "}
                    <MuiLink component={NextLink} href="/shifts">
                      Shifts page
                    </MuiLink>
                    .
                  </Typography>
                  <Typography color="text.secondary" variant="body2">
                    Note: To review this training material later, use the links
                    from the completed checklist item on your account. From
                    there, you can return to the course on Hive or view/print a
                    PDF copy of the course.
                  </Typography>
                </>
              )}
            </CardContent>
          </Card>
        </Box>
      </Container>
    </>
  );
};
