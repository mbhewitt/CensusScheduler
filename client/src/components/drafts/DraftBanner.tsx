"use client";

import { Alert, Button } from "@mui/material";
import Link from "next/link";
import useSWR from "swr";

import { fetcherGet } from "@/utils/fetcher";

// #907: tells an editor that changes here are waiting in Drafts. Only
// SuperAdmins + FormEditors can list drafts; for anyone else the API says
// 403 and this shows nothing.
export const DraftBanner = ({ prefix }: { prefix: string }) => {
  const { data } = useSWR<{ by: string; label: string }[]>(
    `/api/drafts?prefix=${encodeURIComponent(prefix)}`,
    fetcherGet,
    { shouldRetryOnError: false }
  );
  if (!data?.length) return null;
  return (
    <Alert
      action={
        <Button component={Link} href="/drafts" size="small">
          Review
        </Button>
      }
      severity="info"
      sx={{ mb: 2 }}
    >
      {data.length === 1
        ? `Unpublished draft: ${data[0].label} (saved by ${data[0].by}).`
        : `${data.length} unpublished drafts here.`}{" "}
      Live pages show the published version until it&apos;s published.
    </Alert>
  );
};
