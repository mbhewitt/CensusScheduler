"use client";

import {
  Box,
  Button,
  Container,
  MenuItem,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import Link from "next/link";
import { useSnackbar } from "notistack";
import { useState } from "react";
import useSWR from "swr";

import { SnackbarText } from "@/components/general/SnackbarText";
import { Hero } from "@/components/layout/Hero";
import { DraftBanner } from "@/components/drafts/DraftBanner";
import type { IForm } from "@/lib/forms";
import { DRAFT_SAVED, fetcherGet, fetcherTrigger } from "@/utils/fetcher";

interface IWindow {
  announcedAt: string | null;
  closeAt: string | null;
  embargoFrom: string;
  id: number;
  releaseAt: string;
  shiftName: string | null;
  shiftNameId: number | null;
}

const when = (t: string | null) => (t ? t.slice(0, 16) : "—");

// Publishing (#869, Mew 2026-11-29 option A): every dated open / close in one
// place. Shift windows hide shifts from volunteers before they open and after
// they close (admins still see them); forms are listed with their own dates.
export const Publishing = () => {
  const theme = useTheme();
  const { data, mutate } = useSWR<IWindow[]>("/api/shift-release", fetcherGet);
  const { data: types } = useSWR<{ id: number; name: string }[]>(
    "/api/shifts/types",
    fetcherGet
  );
  const { data: forms } = useSWR<IForm[]>("/api/forms?all=1", fetcherGet);
  const { enqueueSnackbar } = useSnackbar();
  const [embargoFrom, setEmbargoFrom] = useState("");
  const [shiftNameId, setShiftNameId] = useState("");
  const [releaseAt, setReleaseAt] = useState("");
  const [closeAt, setCloseAt] = useState("");

  // #907: windows change only when a FormEditor publishes the draft
  const send = async (
    method: string,
    label: string,
    body?: object,
    query = "",
    before: object | null = null
  ) => {
    try {
      await fetcherTrigger(`/api/shift-release${query}`, {
        arg: { body, draft: { before, label }, method },
      });
      mutate();
      enqueueSnackbar(
        <SnackbarText>
          {label}: {DRAFT_SAVED}
        </SnackbarText>,
        {
          variant: "success",
        }
      );
      return true;
    } catch (error) {
      enqueueSnackbar(
        <SnackbarText>
          <strong>{(error as Error).message}</strong>
        </SnackbarText>,
        { persist: true, variant: "error" }
      );
      return false;
    }
  };

  return (
    <>
      <Hero
        imageStyles={{
          backgroundColor: theme.palette.primary.light,
          backgroundImage: `linear-gradient(${theme.palette.primary.main}, ${theme.palette.secondary.main})`,
        }}
        text="Publishing"
      />
      <Container component="main" sx={{ mb: 6 }}>
        <DraftBanner prefix={"/api/shift-release"} />
        <Box component="section">
          <Typography component="h2" variant="h6">
            Shifts
          </Typography>
          <Typography sx={{ mb: 2 }} variant="body2">
            Volunteers can&apos;t see or sign up for the shifts a window covers
            before it opens or after it closes (Pacific). Admins always see
            them. &quot;All on-playa shifts&quot; leaves meetings alone; pick a
            shift type to cover just that type. A window covers shifts from its
            &quot;Dated from&quot; day until a week after that event&apos;s
            Labor Day, not later years. When a window opens, an announcement
            goes to Discord and the mailing list.
          </Typography>
          <Table size="small" sx={{ mb: 2 }}>
            <TableHead>
              <TableRow>
                <TableCell>Shifts</TableCell>
                <TableCell>Dated from</TableCell>
                <TableCell>Opens</TableCell>
                <TableCell>Closes</TableCell>
                <TableCell />
              </TableRow>
            </TableHead>
            <TableBody>
              {data?.map((r) => (
                <TableRow key={r.id}>
                  <TableCell>{r.shiftName ?? "All on-playa shifts"}</TableCell>
                  <TableCell>{r.embargoFrom}</TableCell>
                  <TableCell>
                    {when(r.releaseAt)}
                    {r.announcedAt ? " (announced)" : ""}
                  </TableCell>
                  <TableCell>{when(r.closeAt)}</TableCell>
                  <TableCell>
                    <Button
                      color="error"
                      onClick={() =>
                        send(
                          "DELETE",
                          `Remove window: ${r.shiftName ?? "All on-playa shifts"}`,
                          undefined,
                          `?id=${r.id}`,
                          r
                        )
                      }
                      size="small"
                    >
                      Remove
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Stack direction={{ xs: "column", md: "row" }} gap={2}>
            <TextField
              label="Shifts"
              onChange={(e) => setShiftNameId(e.target.value)}
              select
              size="small"
              sx={{ minWidth: 220 }}
              value={shiftNameId}
            >
              <MenuItem value="">All on-playa shifts</MenuItem>
              {(types ?? []).map((t) => (
                <MenuItem key={t.id} value={String(t.id)}>
                  {t.name}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              label="Dated from"
              onChange={(e) => setEmbargoFrom(e.target.value)}
              slotProps={{ inputLabel: { shrink: true } }}
              size="small"
              type="date"
              value={embargoFrom}
            />
            <TextField
              label="Opens"
              onChange={(e) => setReleaseAt(e.target.value)}
              slotProps={{ inputLabel: { shrink: true } }}
              size="small"
              type="datetime-local"
              value={releaseAt}
            />
            <TextField
              label="Closes (optional)"
              onChange={(e) => setCloseAt(e.target.value)}
              slotProps={{ inputLabel: { shrink: true } }}
              size="small"
              type="datetime-local"
              value={closeAt}
            />
            <Button
              disabled={!embargoFrom || !releaseAt}
              onClick={async () => {
                if (
                  await send("POST", "New publishing window", {
                    closeAt: closeAt || null,
                    embargoFrom,
                    releaseAt,
                    shiftNameId: Number(shiftNameId) || null,
                  })
                ) {
                  setEmbargoFrom("");
                  setShiftNameId("");
                  setReleaseAt("");
                  setCloseAt("");
                }
              }}
              variant="contained"
            >
              Add window
            </Button>
          </Stack>
        </Box>

        <Box component="section" sx={{ mt: 5 }}>
          <Typography component="h2" variant="h6">
            Forms
          </Typography>
          <Typography sx={{ mb: 2 }} variant="body2">
            Set on each form&apos;s edit page. Blank = no limit.
          </Typography>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Form</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Opens</TableCell>
                <TableCell>Closes</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {forms?.map((f) => (
                <TableRow key={f.formId}>
                  <TableCell>
                    <Link href={`/forms/${f.formId}/edit`}>{f.title}</Link>
                  </TableCell>
                  <TableCell>{f.status}</TableCell>
                  <TableCell>{when(f.opensAt)}</TableCell>
                  <TableCell>{when(f.closesAt)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Box>
      </Container>
    </>
  );
};
