"use client";

import {
  Alert,
  Button,
  Card,
  CardContent,
  Container,
  Typography,
} from "@mui/material";
import Link from "next/link";
import useSWR from "swr";
import useSWRMutation from "swr/mutation";

import { Loading } from "@/components/general/Loading";
import { Hero } from "@/components/layout/Hero";
import { fetcherGet, fetcherTrigger } from "@/utils/fetcher";

interface IState {
  email: string;
  unsubscribed: boolean;
}

const SignInLink = ({ children }: { children: string }) => (
  <Button component={Link} href="/unsubscribe" variant="outlined">
    {children}
  </Button>
);

// UX-23: what a signed link from an email opens, signed in or not. It can
// only unsubscribe; turning email back on takes a sign-in.
export const UnsubscribeLink = ({ token }: { token: string }) => {
  const url = `/api/unsubscribe?t=${encodeURIComponent(token)}`;
  const { data, error, mutate } = useSWR<IState>(url, fetcherGet, {
    shouldRetryOnError: false,
  });
  const {
    error: saveError,
    isMutating,
    trigger,
  } = useSWRMutation(url, fetcherTrigger);

  return (
    <>
      <Hero
        imageStyles={{
          backgroundImage: "url(/banners/temple-burn.jpg)",
          backgroundSize: "cover",
        }}
        text="Unsubscribe"
      />
      <Container component="main" maxWidth="sm" sx={{ pb: 4 }}>
        {error ? (
          <>
            <Alert severity="warning" sx={{ mb: 2 }}>
              {error.message} It may be incomplete, or your email address may
              have changed since it was sent. Sign in to change your email
              settings.
            </Alert>
            <SignInLink>Sign in to unsubscribe</SignInLink>
          </>
        ) : !data ? (
          <Loading />
        ) : (
          <Card>
            <CardContent>
              {data.unsubscribed ? (
                <>
                  <Alert severity="success" sx={{ mb: 2 }}>
                    {data.email} is unsubscribed from Census email.
                  </Alert>
                  <Typography>
                    To get email again, sign in and open My profile.
                  </Typography>
                </>
              ) : (
                <>
                  <Typography sx={{ mb: 2 }}>
                    Stop Census email to <strong>{data.email}</strong>? Shift
                    emails, calendar invites and reminders stop. Messages you ask
                    for, and your Setup Access Pass (SAP), still arrive.
                  </Typography>
                  {saveError && (
                    <Alert severity="error" sx={{ mb: 2 }}>
                      {saveError.message}
                    </Alert>
                  )}
                  <Button
                    disabled={isMutating}
                    fullWidth
                    onClick={async () => {
                      try {
                        await mutate(await trigger({ method: "POST" }), false);
                      } catch {
                        // shown from saveError
                      }
                    }}
                    size="large"
                    variant="contained"
                  >
                    Unsubscribe
                  </Button>
                </>
              )}
            </CardContent>
          </Card>
        )}
      </Container>
    </>
  );
};
