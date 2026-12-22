"use client";

import { Button, Stack, Typography } from "@mui/material";
import Link from "next/link";
import useSWR from "swr";

import { OfflineLink } from "@/components/general/OfflineLink";
import { QrImage } from "@/components/general/QrImage";
import { factFrom } from "@/lib/facts";
import { fetcherGet } from "@/utils/fetcher";

// The "promote the post-event survey" checklist item (#855, #548). The links
// are the shared facts, edited on /shared-text.
export const SurveyPromo = ({ phase }: { phase: "before" | "open" }) => {
  const { data: content } = useSWR<Record<string, { html: string }>>(
    "/api/content",
    fetcherGet
  );

  if (phase === "before") {
    return (
      <Stack alignItems="flex-start" spacing={1}>
        <Typography>
          After the event, Black Rock City (BRC) Census asks everyone who was
          there to fill out an online survey. Add a reminder to your calendar
          now, and pass the reminder page on to your campmates.
        </Typography>
        <Button
          component={Link}
          href="/census-survey-reminders"
          variant="contained"
        >
          Add survey reminders
        </Button>
      </Stack>
    );
  }

  if (!content) return null;
  const saved = Object.fromEntries(
    Object.entries(content).map(([slug, v]) => [slug, v.html])
  );
  return (
    <Stack alignItems="flex-start" spacing={1}>
      <Typography>
        The Census survey is open. Fill it out, and ask the people you were with
        to fill it out too.
      </Typography>
      <Typography>
        <OfflineLink
          href={factFrom(saved, "fact.survey.link")}
          label="Take the Census survey"
        />
      </Typography>
      <Typography>
        Someone next to you can scan this code to open it.
      </Typography>
      <QrImage
        alt="QR code for the Census survey"
        fileName="census-survey-qr.png"
        value={factFrom(saved, "fact.survey.link.qr")}
      />
    </Stack>
  );
};
