"use client";

import { Edit as EditIcon, History as HistoryIcon } from "@mui/icons-material";
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  List,
  ListItemButton,
  ListItemText,
  Stack,
} from "@mui/material";
import dynamic from "next/dynamic";
import { useSnackbar } from "notistack";
import { useContext, useState } from "react";
import useSWR from "swr";

import type { IContentVersion } from "@/components/content/ContentEditor";
import { ContentHtml, FormattedText } from "@/components/general/FormattedText";
import { SnackbarText } from "@/components/general/SnackbarText";
import { DeveloperModeContext } from "@/state/developer-mode/context";
import { SessionContext } from "@/state/session/context";
import { checkIsSuperAdmin } from "@/utils/checkIsRoleExist";
import { fetcherGet } from "@/utils/fetcher";

const ContentEditor = dynamic(
  () => import("@/components/content/ContentEditor"),
  {
    ssr: false,
  }
);

interface IEditableContentProps {
  // the copy as built into the app; shown until someone saves a version
  fallbackHtml: string;
  slug: string;
}

// One editable block of app copy (#795 / #873). Everyone sees the text;
// SuperAdmins also get Edit and History.
export const EditableContent = ({
  fallbackHtml,
  slug,
}: IEditableContentProps) => {
  const {
    developerModeState: { accountType },
  } = useContext(DeveloperModeContext);
  const {
    sessionState: {
      user: { roleList },
    },
  } = useContext(SessionContext);
  const isSuperAdmin = checkIsSuperAdmin(accountType, roleList);
  const { data, mutate } = useSWR<Record<string, { html: string; id: number }>>(
    "/api/content",
    fetcherGet
  );
  const [mode, setMode] = useState<"edit" | "history" | "view">("view");
  const row = data?.[slug];
  const html = row?.html ?? fallbackHtml;

  return (
    <Box data-content-slug={slug}>
      {mode === "edit" ? (
        <ContentEditor
          baseId={row?.id ?? null}
          initialHtml={html}
          onCancel={() => setMode("view")}
          onSaved={() => {
            mutate();
            setMode("view");
          }}
          slug={slug}
        />
      ) : (
        <ContentHtml html={html} />
      )}
      {isSuperAdmin && mode !== "edit" && (
        <Stack
          direction="row"
          justifyContent="flex-end"
          spacing={1}
          sx={{ mt: 1 }}
        >
          <Button
            disabled={!data}
            onClick={() => setMode("edit")}
            size="small"
            startIcon={<EditIcon />}
          >
            Edit
          </Button>
          <Button
            onClick={() => setMode("history")}
            size="small"
            startIcon={<HistoryIcon />}
          >
            History
          </Button>
        </Stack>
      )}
      {mode === "history" && (
        <ContentHistory
          currentId={row?.id ?? null}
          fallbackHtml={fallbackHtml}
          onClose={() => setMode("view")}
          onRestored={() => {
            mutate();
            setMode("view");
          }}
          slug={slug}
        />
      )}
    </Box>
  );
};

interface IContentHistoryProps {
  currentId: number | null;
  fallbackHtml: string;
  onClose: () => void;
  onRestored: () => void;
  slug: string;
}

// Saved versions, newest first, with who + when; restoring saves the old
// text as a new version so nothing is ever lost.
const ContentHistory = ({
  currentId,
  fallbackHtml,
  onClose,
  onRestored,
  slug,
}: IContentHistoryProps) => {
  const { enqueueSnackbar } = useSnackbar();
  const { data: versions } = useSWR<IContentVersion[]>(
    `/api/content/${slug}`,
    fetcherGet
  );
  const builtIn: IContentVersion = {
    changedBy: null,
    html: fallbackHtml,
    id: 0,
    savedAt: "",
  };
  const list = [...(versions ?? []), builtIn];

  const restore = async (selected: IContentVersion) => {
    const res = await fetch(`/api/content/${slug}`, {
      body: JSON.stringify({ baseId: currentId, html: selected.html }),
      method: "PUT",
    });
    const body = await res.json().catch(() => null);
    if (!res.ok) {
      enqueueSnackbar(
        <SnackbarText>
          {res.status === 409
            ? "Someone saved this section in the meantime. Close and reopen History."
            : (body?.message ?? "Restore failed")}
        </SnackbarText>,
        { variant: "error" }
      );
      return;
    }
    onRestored();
  };

  return (
    <VersionHistoryDialog
      isPickDisabled={(v) =>
        v.id === currentId || (v.id === 0 && currentId === null)
      }
      label={(v) =>
        v.id === 0
          ? { primary: "Built-in text", secondary: "as shipped in the app" }
          : {
              primary: `${v.savedAt.slice(0, 16)}${v.id === currentId ? " (current)" : ""}`,
              secondary: v.changedBy ?? "unknown",
            }
      }
      onClose={onClose}
      onPick={restore}
      pickLabel="Restore this version"
      versions={list}
    />
  );
};

interface IVersionHistoryDialogProps {
  isPickDisabled: (v: IContentVersion) => boolean;
  label: (v: IContentVersion) => { primary: string; secondary: string };
  onClose: () => void;
  onPick: (v: IContentVersion) => void;
  pickLabel: string;
  versions: IContentVersion[]; // newest first
}

// Google-Docs-style history: versions on the left with who + when, the
// selected one previewed on the right.
export const VersionHistoryDialog = ({
  isPickDisabled,
  label,
  onClose,
  onPick,
  pickLabel,
  versions,
}: IVersionHistoryDialogProps) => {
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const selected = versions.find((v) => v.id === selectedId) ?? versions[0];

  return (
    <Dialog fullWidth maxWidth="lg" onClose={onClose} open>
      <DialogTitle>Version history</DialogTitle>
      <DialogContent dividers sx={{ display: "flex", gap: 2 }}>
        <List dense sx={{ flex: "0 0 240px", overflowY: "auto" }}>
          {versions.map((v) => (
            <ListItemButton
              key={v.id}
              onClick={() => setSelectedId(v.id)}
              selected={v.id === selected?.id}
            >
              <ListItemText {...label(v)} />
            </ListItemButton>
          ))}
        </List>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          {selected && <FormattedText text={selected.html} />}
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
        <Button
          disabled={!selected || isPickDisabled(selected)}
          onClick={() => selected && onPick(selected)}
          variant="contained"
        >
          {pickLabel}
        </Button>
      </DialogActions>
    </Dialog>
  );
};
