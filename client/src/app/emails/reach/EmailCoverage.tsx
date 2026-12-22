"use client";

import { Card, CardContent, Container, Typography } from "@mui/material";
import Link from "next/link";
import useSWR from "swr";

import { ErrorPage } from "@/components/general/ErrorPage";
import { Loading } from "@/components/general/Loading";
import { Hero } from "@/components/layout/Hero";
import type { IResEmailCoverage } from "@/pages/api/emails/coverage";
import { fetcherGet } from "@/utils/fetcher";

// #753: for each place a volunteer can be, the email that reaches them.
export const EmailCoverage = () => {
  const { data, error } = useSWR<IResEmailCoverage>(
    "/api/emails/coverage",
    fetcherGet
  );

  if (error) return <ErrorPage />;
  if (!data) return <Loading />;

  return (
    <>
      <Hero
        imageStyles={{
          backgroundImage: "url(/banners/desk-group.jpg)",
          backgroundSize: "cover",
        }}
        text="Email coverage"
      />
      <Container component="main" sx={{ mb: 6 }}>
        <Typography sx={{ mb: 2 }}>
          Where volunteers are now, and which email reaches them. People who
          unsubscribed or are Do Not Contact are not counted. Nothing here sends
          anything. See <Link href="/emails/catalog">the email catalog</Link>{" "}
          for when each one goes.
        </Typography>
        {data.states.map(({ emails, got, label, people, who }) => (
          <Card
            aria-label={label}
            component="section"
            key={label}
            sx={{ mb: 2 }}
          >
            <CardContent>
              <Typography component="h2" sx={{ mb: 1 }} variant="h6">
                {label}
              </Typography>
              <Typography sx={{ mb: 1 }} variant="body2">
                {who}
              </Typography>
              <Typography sx={{ mb: 1 }} variant="body2">
                <strong>People now:</strong> {people}.{" "}
                <strong>Sent one of these emails:</strong> {got}.
              </Typography>
              {emails.map((e) => (
                <Typography key={e.name} variant="body2">
                  {e.name} ({e.sentBy.toLowerCase()}
                  {e.off ? ", switched off" : ""})
                </Typography>
              ))}
              {emails.every((e) => e.off) && (
                <Typography color="error" sx={{ mt: 1 }} variant="subtitle2">
                  No email reaches these people.
                </Typography>
              )}
            </CardContent>
          </Card>
        ))}
      </Container>
    </>
  );
};
