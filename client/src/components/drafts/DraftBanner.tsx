"use client";

import { Alert, Box, Button } from "@mui/material";
import Link from "next/link";
import { useSnackbar } from "notistack";
import useSWR from "swr";

import { SnackbarText } from "@/components/general/SnackbarText";
import { fetcherGet, fetcherTrigger } from "@/utils/fetcher";

// #907: tells an editor that changes here are waiting in Drafts. Only
// SuperAdmins + FormEditors can list drafts; for anyone else the API says
// 403 and this shows nothing. #1057: `editing` is the path this page's Save
// writes; while a draft of it waits, the API refuses a second one, so it can
// be discarded from here.
export const DraftBanner = ({
  editing,
  prefix,
}: {
  editing?: string;
  prefix: string;
}) => {
  const { enqueueSnackbar } = useSnackbar();
  const { data: found, mutate } = useSWR<
    {
      by: string;
      id: number;
      label: string;
      method: string;
      path: string;
    }[]
  >(`/api/drafts?prefix=${encodeURIComponent(prefix)}`, fetcherGet, {
    shouldRetryOnError: false,
  });
  // the API matches on the text's start, so type 12 would also list type 120
  const data = found?.filter(
    ({ path }) =>
      path === prefix ||
      path.startsWith(`${prefix}/`) ||
      path.startsWith(`${prefix}?`)
  );
  if (!data?.length) return null;
  const waiting = data.find(
    (d) => d.method === "PATCH" && d.path === editing
  );
  const discard = async ({ id, label }: { id: number; label: string }) => {
    if (
      !window.confirm(`Discard the draft "${label}"? This can't be undone.`)
    ) {
      return;
    }
    try {
      await fetcherTrigger(`/api/drafts?id=${id}`, {
        arg: { method: "DELETE" },
      });
    } catch (err) {
      enqueueSnackbar(<SnackbarText>{(err as Error).message}</SnackbarText>, {
        persist: true,
        variant: "error",
      });
    }
    mutate();
  };
  return (
    <Alert
      action={
        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
          <Button component={Link} href="/drafts" size="small">
            Review
          </Button>
          {waiting && (
            <Button color="error" onClick={() => discard(waiting)} size="small">
              Discard
            </Button>
          )}
        </Box>
      }
      severity={waiting ? "warning" : "info"}
      sx={{ mb: 2 }}
    >
      {waiting ? (
        <>
          Unpublished draft: {waiting.label} (saved by {waiting.by}). This page
          shows the published version, not the draft. Publish or discard the
          draft before you save a new one.
        </>
      ) : (
        <>
          {data.length === 1
            ? `Unpublished draft: ${data[0].label} (saved by ${data[0].by}).`
            : `${data.length} unpublished drafts here.`}{" "}
          Live pages show the published version until it&apos;s published.
        </>
      )}
    </Alert>
  );
};
