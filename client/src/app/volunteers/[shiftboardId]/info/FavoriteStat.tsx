"use client";

import {
  ContentCopy as ContentCopyIcon,
  Insights as InsightsIcon,
} from "@mui/icons-material";
import { Alert, Box, Button, MenuItem, TextField } from "@mui/material";
import Link from "next/link";
import { useSnackbar } from "notistack";
import useSWR from "swr";

import { SnackbarText } from "@/components/general/SnackbarText";
import { CENSUS_STATS, censusStat, statStatus } from "@/lib/censusStats";
import { fetcherGet, fetcherTrigger } from "@/utils/fetcher";

// #968: the favorite Census stat badge. The owner picks from published stats;
// each one links to the report it is quoted from.
export const FavoriteStat = ({
  isSelfView,
  shiftboardId,
}: {
  isSelfView: boolean;
  shiftboardId: number | string;
}) => {
  const url = `/api/volunteers/${shiftboardId}/favorite-stat`;
  const { data, mutate } = useSWR<{ statId: null | string }>(url, fetcherGet);
  const { enqueueSnackbar } = useSnackbar();
  if (!data) return null;
  const stat = censusStat(data.statId);
  if (!stat && !isSelfView) return null;

  const say = (text: string, variant: "error" | "success") =>
    enqueueSnackbar(<SnackbarText>{text}</SnackbarText>, { variant });
  const pick = async (statId: string) => {
    try {
      await fetcherTrigger(url, {
        arg: { body: { statId: statId || null }, method: "PUT" },
      });
      await mutate();
    } catch (err) {
      say((err as Error).message, "error");
    }
  };
  const copy = async () => {
    try {
      // no clipboard on a plain-http tablet
      await navigator.clipboard.writeText(statStatus(stat!));
      say("Copied. Paste it into your status.", "success");
    } catch {
      say("Could not copy. Select the text and copy it.", "error");
    }
  };

  return (
    <Box sx={{ mb: 2 }}>
      {stat && (
        <Alert
          data-testid="favorite-stat"
          icon={<InsightsIcon />}
          severity="info"
          sx={{ mb: 1 }}
          variant="outlined"
        >
          &ldquo;{stat.quote}&rdquo;{" "}
          <Link
            href={stat.href}
            style={{ textDecoration: "underline" }}
            target="_blank"
          >
            {stat.report}
          </Link>
        </Alert>
      )}
      {isSelfView && (
        <Box
          sx={{
            alignItems: "center",
            display: "flex",
            flexWrap: "wrap",
            gap: 1,
          }}
        >
          <TextField
            label="Favorite Census stat"
            onChange={(e) => pick(e.target.value)}
            select
            size="small"
            sx={{ flex: "1 1 240px", maxWidth: 520 }}
            value={stat?.id ?? ""}
          >
            <MenuItem value="">
              <em>None</em>
            </MenuItem>
            {CENSUS_STATS.map((s) => (
              <MenuItem key={s.id} sx={{ whiteSpace: "normal" }} value={s.id}>
                {statStatus(s)}
              </MenuItem>
            ))}
          </TextField>
          {stat && (
            <Button onClick={copy} startIcon={<ContentCopyIcon />}>
              Copy to my status
            </Button>
          )}
        </Box>
      )}
    </Box>
  );
};
