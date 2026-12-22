"use client";

import {
  ExpandMore as ExpandMoreIcon,
  StickyNote2 as StickyNote2Icon,
} from "@mui/icons-material";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Box,
  Button,
  Stack,
  Typography,
} from "@mui/material";
import dayjs from "dayjs";
import Link from "next/link";
import { useContext, useState, useSyncExternalStore } from "react";
import useSWR from "swr";

import { NoteComposer, type INoteDraft } from "@/components/general/NoteComposer";
import { WrittenBy } from "@/components/general/WrittenBy";
import type { IResNote, IResShiftNotes } from "@/components/types/notes";
import { SessionContext } from "@/state/session/context";
import { fetcherGet } from "@/utils/fetcher";
import { getOutbox, send, subscribe } from "@/utils/outbox";

const KINDS = [
  { label: "Note", value: "general" },
  { label: "For the next shift lead", value: "next_shift" },
  { label: "For coordinators", value: "coordinators" }, // #767
];

const Note = ({ item, isHere }: { item: IResNote; isHere: boolean }) => (
  <Box sx={{ borderColor: "divider", borderLeft: 3, pl: 1.5 }}>
    {item.kind !== "general" && (
      <Typography color="primary" sx={{ fontWeight: 700 }} variant="caption">
        {KINDS.find((k) => k.value === item.kind)?.label}
      </Typography>
    )}
    <Typography sx={{ whiteSpace: "pre-wrap" }}>{item.note}</Typography>
    {!isHere && (
      <Typography color="text.secondary" display="block" variant="caption">
        From the {dayjs(item.startTime).format("ddd MMM D, HH:mm")} shift
      </Typography>
    )}
    <WrittenBy written={item.written} />
  </Box>
);

// #744: notes about the shift as a whole. Closed until tapped: tablets are
// shared and these are for leads and coordinators only.
export const ShiftNotes = ({ timeId }: { timeId: number }) => {
  const {
    sessionState: {
      user: { shiftboardId },
    },
  } = useContext(SessionContext);
  const url = `/api/shifts/${timeId}/notes`;
  const { data, error, mutate } = useSWR<IResShiftNotes>(url, fetcherGet);
  const [showAll, setShowAll] = useState(false);

  const notes = data?.notes ?? [];
  // this shift's own, and what earlier leads left for whoever came next
  const shown = notes.filter(
    (n) => showAll || n.shiftTimesId === timeId || n.kind === "next_shift"
  );

  // written here and still only on this tablet
  const waiting = useSyncExternalStore(subscribe, getOutbox, getOutbox)
    .entries.filter((e) => e.url === url)
    .map((e) => ({ id: e.id, ...(e.body as Partial<INoteDraft>) }))
    .filter((e) => !("shiftboardId" in e));

  // #767: what an earlier lead left for whoever leads this one
  const leftForYou = notes.filter(
    (n) => n.kind === "next_shift" && n.shiftTimesId !== timeId
  ).length;

  const save = async ({ clientKey, kind, note }: INoteDraft) => {
    const result = await send({
      body: { clientKey, kind, note },
      id: clientKey,
      label: "shift note",
      method: "POST",
      url,
    });
    if (result === "sent") await mutate();
    return result;
  };

  return (
    <Accordion disableGutters sx={{ mb: 2 }} variant="outlined">
      <AccordionSummary expandIcon={<ExpandMoreIcon />} sx={{ minHeight: 56 }}>
        <StickyNote2Icon sx={{ mr: 1 }} />
        <Typography component="h2" variant="h6">
          Shift notes{data ? ` (${shown.length})` : ""}
          {leftForYou > 0 && ` — ${leftForYou} left for the next lead`}
        </Typography>
      </AccordionSummary>
      <AccordionDetails>
        <Stack spacing={2}>
          <Typography color="text.secondary" variant="body2">
            Only shift leads and coordinators can read these. Write about the
            shift; what you say about one person belongs in their review.
          </Typography>
          {error && !data && (
            <Alert severity="warning">
              Earlier notes could not be loaded.
            </Alert>
          )}
          {shown.map((item) => (
            <Note
              isHere={item.shiftTimesId === timeId}
              item={item}
              key={item.id}
            />
          ))}
          {notes.length > shown.length && (
            <Button
              onClick={() => setShowAll(true)}
              sx={{ alignSelf: "flex-start" }}
            >
              Show {notes.length - shown.length} more from earlier shifts
            </Button>
          )}
          {waiting.map((item) => (
            <Box key={item.id} sx={{ borderLeft: 3, pl: 1.5 }}>
              <Typography sx={{ fontWeight: 700 }} variant="caption">
                Not sent yet
              </Typography>
              <Typography sx={{ whiteSpace: "pre-wrap" }}>
                {item.note}
              </Typography>
            </Box>
          ))}
          {data?.canWrite !== false && (
            <NoteComposer
              draftKey={`census-note:${shiftboardId}:shift:${timeId}`}
              kinds={KINDS}
              label="Note about this shift"
              onSave={save}
            />
          )}
          {data?.canReviewAll && (
            <Link href="/shift-notes">All shift notes</Link>
          )}
        </Stack>
      </AccordionDetails>
    </Accordion>
  );
};
