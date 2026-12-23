"use client";

import {
  ExpandMore as ExpandMoreIcon,
  TaskAlt as TaskAltIcon,
} from "@mui/icons-material";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Button,
  Stack,
  Typography,
} from "@mui/material";
import { useSyncExternalStore } from "react";
import useSWR from "swr";

import type { IResShiftChecklist } from "@/components/types/checklists";
import type { IResShiftVolunteerRowItem } from "@/components/types/shifts";
import { fetcherGet } from "@/utils/fetcher";
import { getOutbox, subscribe } from "@/utils/outbox";

// #763: what is still open before this shift is done. A soft gate: it lists,
// it never blocks.
export const CloseOut = ({
  onReview,
  timeId,
  volunteerList,
}: {
  onReview: (person: IResShiftVolunteerRowItem) => void;
  timeId: number;
  volunteerList: IResShiftVolunteerRowItem[];
}) => {
  const { entries } = useSyncExternalStore(subscribe, getOutbox, getOutbox);
  const { data } = useSWR<IResShiftChecklist>(
    `/api/shifts/${timeId}/checklist`,
    fetcherGet
  );

  const unsent = new Set(entries.map((e) => e.id));
  const unreviewed = volunteerList.filter(
    (v) =>
      v.isCheckedIn &&
      v.canReview &&
      !v.rating &&
      !v.notes &&
      !unsent.has(`review-${v.shiftboardId}-${v.timePositionId}`)
  );
  const notIn = volunteerList.filter((v) => !v.isCheckedIn);
  const steps = (data?.lists ?? []).map((l) => {
    const items = l.sections.flatMap((s) => s.items);
    return {
      label: l.label,
      left: items.filter((i) => !i.ticked).length,
      total: items.length,
    };
  });
  const open =
    unreviewed.length +
    notIn.length +
    entries.length +
    steps.filter((s) => s.left).length;

  return (
    <Accordion
      disableGutters
      // names stay out of the page until someone opens it
      slotProps={{ transition: { unmountOnExit: true } }}
      sx={{ mb: 2 }}
      variant="outlined"
    >
      <AccordionSummary expandIcon={<ExpandMoreIcon />} sx={{ minHeight: 56 }}>
        <TaskAltIcon sx={{ mr: 1 }} />
        <Typography component="h2" variant="h6">
          Close out{unreviewed.length > 0 && ` (${unreviewed.length} to review)`}
        </Typography>
      </AccordionSummary>
      <AccordionDetails>
        <Stack alignItems="flex-start" spacing={1.5}>
          {data && !open && (
            <Alert severity="success">
              Shift fully synced: everyone is checked in, reviews are written,
              the checklist is done and nothing is waiting on this tablet.
            </Alert>
          )}
          {entries.length > 0 && (
            <Alert severity="warning">
              {entries.length} still only on this tablet. Stay until it has a
              connection.
            </Alert>
          )}
          {notIn.length > 0 && (
            <Typography>
              Not checked in: {notIn.map((v) => v.playaName).join(", ")}
            </Typography>
          )}
          {steps
            .filter((s) => s.left)
            .map((s) => (
              <Typography key={s.label}>
                {s.label} checklist: {s.left} of {s.total} steps not ticked
              </Typography>
            ))}
          {unreviewed.length > 0 && (
            <>
              <Typography>Checked in, not reviewed yet:</Typography>
              {unreviewed.map((v) => (
                <Button
                  key={`${v.shiftboardId}-${v.timePositionId}`}
                  onClick={() => onReview(v)}
                  sx={{ minHeight: 48 }}
                  variant="outlined"
                >
                  Review {v.playaName}
                </Button>
              ))}
            </>
          )}
        </Stack>
      </AccordionDetails>
    </Accordion>
  );
};
