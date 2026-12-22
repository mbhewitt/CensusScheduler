"use client";

import { Box, Card, CardContent, Container, Typography } from "@mui/material";
import Link from "next/link";
import useSWR from "swr";

import { ErrorPage } from "@/components/general/ErrorPage";
import { Loading } from "@/components/general/Loading";
import { Hero } from "@/components/layout/Hero";
import type { IEmailStats, IResEmailCatalog } from "@/pages/api/emails/catalog";
import type { IResEmailDue } from "@/pages/api/emails/due";
import { fetcherGet } from "@/utils/fetcher";

const UNSUBSCRIBED = {
  job: "The app leaves out Do Not Contact. The job decides about people who unsubscribed.",
  sent: "Sent even to people who unsubscribed. Do Not Contact is left out.",
  skipped: "People who unsubscribed or are Do Not Contact are left out.",
};

const sentLine = ({ failed, last, recent, sent, waiting }: IEmailStats) =>
  [
    sent
      ? `${recent} in the last 30 days, ${sent} in all, last on ${last}.`
      : "Nothing sent yet.",
    waiting ? `${waiting} waiting to go.` : "",
    failed ? `${failed} failed.` : "",
  ]
    .filter(Boolean)
    .join(" ");

// what the sender would pick up right now; some emails never wait
const dueLine = (
  { category, sentBy }: IResEmailCatalog["kinds"][number],
  { due }: IResEmailDue
) => {
  const waiting = due.find((d) => d.category === category);
  if (waiting) return `${waiting.n} ${waiting.unit}`;
  return sentBy === "Server job"
    ? "Not counted here: the job runs outside the app."
    : "Nothing waits: it goes when the thing happens.";
};

const Line = ({ label, value }: { label: string; value: string }) => (
  <Typography sx={{ mb: 0.5 }} variant="body2">
    <strong>{label}:</strong> {value}
  </Typography>
);

// #757/#761: every email Census sends, when, to whom, and what it says.
export const EmailCatalog = () => {
  const { data, error } = useSWR<IResEmailCatalog>(
    "/api/emails/catalog",
    fetcherGet
  );
  const { data: dry, error: dryError } = useSWR<IResEmailDue>(
    "/api/emails/due",
    fetcherGet
  );

  if (error || dryError) return <ErrorPage />;
  if (!data || !dry) return <Loading />;

  const { categories, templates } = data.unlisted;

  return (
    <>
      <Hero
        imageStyles={{
          backgroundImage: "url(/banners/desk-group.jpg)",
          backgroundSize: "cover",
        }}
        text="Email catalog"
      />
      <Container component="main" sx={{ mb: 6 }}>
        <Typography sx={{ mb: 2 }}>
          Every email Census sends. Nothing on this page sends anything. To
          change the words, use the <Link href="/emails">Emails page</Link>. To
          see which volunteers no email reaches, open{" "}
          <Link href="/emails/coverage">Coverage</Link>.
        </Typography>
        {data.kinds.map((kind) => (
          <Card
            aria-label={kind.name}
            component="section"
            key={kind.category}
            sx={{ mb: 2 }}
          >
            <CardContent>
              <Typography component="h2" sx={{ mb: 1 }} variant="h6">
                {kind.name}
              </Typography>
              <Line label="Sent by" value={kind.sentBy} />
              {kind.off && (
                <Line
                  label="Switched off"
                  value={`Sends nothing until the server setting ${kind.envSwitch}=1.`}
                />
              )}
              <Line label="When" value={kind.when} />
              <Line label="To" value={kind.who} />
              <Line
                label="Unsubscribed"
                value={UNSUBSCRIBED[kind.unsubscribed]}
              />
              <Line label="Due now" value={dueLine(kind, dry)} />
              <Line label="Sent" value={sentLine(kind.stats)} />
              {kind.text.map((t) => (
                <Box
                  component="details"
                  key={t.variant ?? t.subject}
                  sx={{ mt: 1 }}
                >
                  <Typography component="summary" sx={{ cursor: "pointer" }}>
                    What it says{t.variant ? `: ${t.variant}` : ""}
                  </Typography>
                  <Typography sx={{ mt: 1 }} variant="subtitle2">
                    {t.subject}
                  </Typography>
                  <Typography
                    sx={{ overflowWrap: "anywhere", whiteSpace: "pre-wrap" }}
                    variant="body2"
                  >
                    {t.body}
                  </Typography>
                </Box>
              ))}
            </CardContent>
          </Card>
        ))}
        {(categories.length > 0 || templates.length > 0) && (
          <Card
            aria-label="Not described yet"
            component="section"
            sx={{ mb: 2 }}
          >
            <CardContent>
              <Typography component="h2" sx={{ mb: 1 }} variant="h6">
                Not described yet
              </Typography>
              {categories.map((c) => (
                <Line key={c.category} label={c.category} value={sentLine(c)} />
              ))}
              {templates.map((label) => (
                <Line
                  key={label}
                  label={label}
                  value="Editable text with no rule written down."
                />
              ))}
            </CardContent>
          </Card>
        )}
      </Container>
    </>
  );
};
