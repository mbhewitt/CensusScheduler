"use client";

import { NoteAdd as NoteAddIcon } from "@mui/icons-material";
import {
  Alert,
  Button,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import { useState } from "react";

import { NOTE_MAX } from "@/constants";
import { unsentText } from "@/utils/unsentText";

export interface INoteDraft {
  clientKey: string; // one per wording, so a retried save lands once
  kind: string;
  note: string;
}

// not crypto.randomUUID: the lab network is plain http
const newKey = () =>
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;

interface INoteComposerProps {
  draftKey: string; // where unsent text is kept: one per writer and subject
  kinds: { label: string; value: string }[]; // the first is the default
  label: string;
  // "queued": kept on this tablet, to be sent when it has a connection
  onSave: (draft: INoteDraft) => Promise<"queued" | "sent">;
}

// Append-only note box (#744, #765). Typed text is kept until the server
// confirms it: a dropped connection or a closed box does not lose it (UX-08).
export const NoteComposer = ({
  draftKey,
  kinds,
  label,
  onSave,
}: INoteComposerProps) => {
  const empty = { clientKey: "", kind: kinds[0].value, note: "" };
  // what this writer typed here and has not saved
  const [draft, setDraft] = useState<INoteDraft>(
    () => (unsentText.get(draftKey) as INoteDraft | undefined) ?? empty
  );
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [saved, setSaved] = useState<"" | "queued" | "sent">("");

  const change = (patch: Partial<INoteDraft>) => {
    const next = { ...draft, ...patch, clientKey: newKey() };
    setDraft(next);
    setError("");
    setSaved("");
    if (next.note) unsentText.set(draftKey, next);
    else unsentText.delete(draftKey);
  };

  const save = async () => {
    const sent = draft;
    setIsSaving(true);
    setError("");
    try {
      setSaved(await onSave(sent));
      // keep anything typed while the save was on its way
      const now = unsentText.get(draftKey) as INoteDraft | undefined;
      if (now?.clientKey === sent.clientKey) unsentText.delete(draftKey);
      setDraft((d) => (d.clientKey === sent.clientKey ? empty : d));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save.");
    }
    setIsSaving(false);
  };

  return (
    <Stack alignItems="flex-start" spacing={1.5}>
      <TextField
        fullWidth
        label={label}
        minRows={3}
        multiline
        onChange={(event) => change({ note: event.target.value })}
        slotProps={{ htmlInput: { maxLength: NOTE_MAX } }}
        value={draft.note}
      />
      {kinds.length > 1 && (
        <ToggleButtonGroup
          aria-label="Kind of note"
          exclusive
          onChange={(_, kind) => kind && change({ kind })}
          sx={{ flexWrap: "wrap" }}
          value={draft.kind}
        >
          {kinds.map(({ label, value }) => (
            <ToggleButton key={value} sx={{ minHeight: 48 }} value={value}>
              {label}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
      )}
      {error && (
        <Alert severity="warning">
          Not saved yet. Your text is still here; tap Add note to try again.
          ({error})
        </Alert>
      )}
      {saved && (
        <Typography color="text.secondary" role="status" variant="body2">
          {saved === "sent" ? "Sent." : "Saved on this tablet, not sent yet."}
        </Typography>
      )}
      <Button
        disabled={!draft.note.trim() || isSaving}
        onClick={save}
        size="large"
        startIcon={<NoteAddIcon />}
        variant="contained"
      >
        Add note
      </Button>
    </Stack>
  );
};
