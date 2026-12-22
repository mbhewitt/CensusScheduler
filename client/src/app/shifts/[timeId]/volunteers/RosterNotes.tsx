"use client";

import {
  Star as StarIcon,
  StickyNote2 as StickyNote2Icon,
} from "@mui/icons-material";
import { Box, Button, Divider, Stack, Typography } from "@mui/material";
import dayjs from "dayjs";
import { useContext } from "react";

import { PastReviews } from "@/app/shifts/[timeId]/volunteers/PastReviews";
import { DialogContainer } from "@/components/general/DialogContainer";
import { NoteComposer, type INoteDraft } from "@/components/general/NoteComposer";
import { WrittenBy } from "@/components/general/WrittenBy";
import type { IResNote } from "@/components/types/notes";
import type { IResShiftVolunteerRowItem } from "@/components/types/shifts";
import { PERSON_NOTE_KINDS } from "@/constants";
import { SessionContext } from "@/state/session/context";
import { send } from "@/utils/outbox";

// #765: what earlier leads wrote about the people on this roster. Text shows
// only after a tap: the tablet is shared and volunteers stand next to it.

// highest stakes first
const ORDER = [
  "do_not_assign",
  "safety",
  "accommodation",
  "skill",
  "preference",
  "standout",
  "general",
];
const sorted = (notes: IResNote[]) =>
  [...notes].sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind));
// relevance is by kind, never by rating
export const relevantNotes = (person: IResShiftVolunteerRowItem) =>
  sorted(person.personNotes.filter((n) => n.kind !== "general"));

export const NotesButton = ({
  onClick,
  person,
}: {
  onClick: () => void;
  person: IResShiftVolunteerRowItem;
}) => {
  const relevant = relevantNotes(person).length;
  const total = person.personNotes.length + person.pastReviews.length;
  if (!total && !person.canReview) return null;
  return (
    <Button
      color={relevant ? "warning" : "inherit"}
      onClick={onClick}
      startIcon={relevant ? <StarIcon /> : <StickyNote2Icon />}
      sx={{ minHeight: 44, whiteSpace: "nowrap" }}
      variant={relevant ? "contained" : "text"}
    >
      Notes{total ? ` (${relevant || total})` : ""}
    </Button>
  );
};

const PersonNote = ({ item }: { item: IResNote }) => (
  <Box
    sx={{
      borderColor: item.kind === "general" ? "divider" : "warning.main",
      borderLeft: 3,
      pl: 1.5,
    }}
  >
    <Typography sx={{ fontWeight: 700 }} variant="caption">
      {PERSON_NOTE_KINDS.find((k) => k.value === item.kind)?.label}
    </Typography>
    <Typography sx={{ whiteSpace: "pre-wrap" }}>{item.note}</Typography>
    <Typography color="text.secondary" display="block" variant="caption">
      From {item.typeName}, {dayjs(item.startTime).format("ddd MMM D, HH:mm")}
    </Typography>
    <WrittenBy written={item.written} />
  </Box>
);

interface IRosterNotesDialogProps {
  // one person: everything, and a box to add a note; else the roster digest
  isDigest: boolean;
  isDialogOpen: boolean;
  onClose: () => void;
  onSaved: () => Promise<unknown>;
  people: IResShiftVolunteerRowItem[];
  timeId: number;
}

export const RosterNotesDialog = ({
  isDialogOpen,
  isDigest,
  onClose,
  onSaved,
  people,
  timeId,
}: IRosterNotesDialogProps) => {
  const {
    sessionState: {
      user: { shiftboardId: me },
    },
  } = useContext(SessionContext);

  const save =
    (shiftboardId: number) =>
    async ({ clientKey, kind, note }: INoteDraft) => {
      const result = await send({
        body: { clientKey, kind, note, shiftboardId },
        id: clientKey,
        label: "note about a volunteer",
        method: "POST",
        url: `/api/shifts/${timeId}/notes`,
      });
      if (result === "sent") await onSaved();
      return result;
    };

  return (
    <DialogContainer
      handleDialogClose={onClose}
      isDialogOpen={isDialogOpen}
      text={isDigest ? "Notes to read" : "Notes"}
    >
      <Stack divider={<Divider />} spacing={3}>
        {people.map((person) => (
          <Stack key={person.shiftboardId} spacing={1.5}>
            <Typography>
              <strong>
                {person.playaName} &quot;{person.worldName}&quot;
              </strong>{" "}
              for <strong>{person.positionName}</strong>
            </Typography>
            {(isDigest
              ? relevantNotes(person)
              : sorted(person.personNotes)
            ).map((item) => (
              <PersonNote item={item} key={item.id} />
            ))}
            {!isDigest && <PastReviews pastReviews={person.pastReviews} />}
            {!isDigest && person.canReview && (
              <NoteComposer
                draftKey={`census-note:${me}:person:${person.shiftboardId}:${timeId}`}
                kinds={PERSON_NOTE_KINDS}
                label="New note about this volunteer"
                onSave={save(person.shiftboardId)}
              />
            )}
          </Stack>
        ))}
      </Stack>
    </DialogContainer>
  );
};
