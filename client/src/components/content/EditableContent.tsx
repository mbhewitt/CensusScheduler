"use client";

import { Edit as EditIcon, History as HistoryIcon } from "@mui/icons-material";
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  List,
  ListItemButton,
  ListItemText,
  MenuItem,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import dynamic from "next/dynamic";
import { useSnackbar } from "notistack";
import { type ReactNode, useContext, useState } from "react";
import useSWR from "swr";

import type { IContentVersion } from "@/components/content/ContentEditor";
import { HelpButton } from "@/components/help/HelpButton";
import { ContentHtml, FormattedText } from "@/components/general/FormattedText";
import { SnackbarText } from "@/components/general/SnackbarText";
import { DeveloperModeContext } from "@/state/developer-mode/context";
import { SessionContext } from "@/state/session/context";
import { usePermissions } from "@/hooks/usePermissions";
import { checkIsContentEditor } from "@/utils/checkIsRoleExist";
import { fetcherGet } from "@/utils/fetcher";
import { htmlDiff } from "@/utils/htmlDiff";
import { textToHtml } from "@/utils/richText";

const ContentEditor = dynamic(
  () => import("@/components/content/ContentEditor"),
  {
    ssr: false,
  }
);

interface IEditableContentProps {
  // shown instead of fallbackHtml until a version is published, for copy
  // that renders richer than its HTML (training, #795 4e)
  children?: ReactNode;
  // the copy as built into the app; shown until someone publishes a version
  fallbackHtml: string;
  slug: string;
}

const when = (v: IContentVersion) => v.savedAt.slice(0, 16);
const post = (slug: string, body: object) =>
  fetch(`/api/content/${slug}`, {
    body: JSON.stringify(body),
    method: "POST",
  });

// One editable block of app copy (#795 / #873). Everyone sees the live text;
// SuperAdmins and ContentEditors also get Edit and History. Edits save as a
// draft; the live text stays until someone reviews the diff and publishes
// (Mew 2026-11-29).
export const EditableContent = ({
  children,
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
  // #817: training editors get the training.* pages (server checks too)
  const permissions = usePermissions(slug.startsWith("training."));
  const isEditor =
    checkIsContentEditor(accountType, roleList) ||
    Boolean(permissions?.has("training:edit"));
  const { enqueueSnackbar } = useSnackbar();
  const { data, mutate } = useSWR<Record<string, { html: string; id: number }>>(
    "/api/content",
    fetcherGet
  );
  const { data: versions, mutate: mutateVersions } = useSWR<IContentVersion[]>(
    isEditor ? `/api/content/${slug}` : null,
    fetcherGet
  );
  const [mode, setMode] = useState<"edit" | "history" | "review" | "view">(
    "view"
  );
  const [isPreview, setIsPreview] = useState(false);
  const html = data?.[slug]?.html ?? fallbackHtml;
  const draft = versions?.find((v) => v.isDraft && v.isCurrent);
  const live = versions?.find((v) => !v.isDraft && v.isCurrent);
  const refresh = () => {
    mutate();
    mutateVersions();
  };
  const act = async (body: object, done: string) => {
    const res = await post(slug, body);
    const json = await res.json().catch(() => null);
    refresh();
    if (!res.ok) {
      enqueueSnackbar(
        <SnackbarText>
          {res.status === 409
            ? "Someone changed this section in the meantime. Have a look and try again."
            : (json?.message ?? "That didn't work")}
        </SnackbarText>,
        { variant: "error" }
      );
      return;
    }
    setMode("view");
    enqueueSnackbar(<SnackbarText>{done}</SnackbarText>, {
      variant: "success",
    });
  };

  return (
    <Box data-content-slug={slug}>
      {mode === "edit" ? (
        <ContentEditor
          baseId={draft?.id ?? live?.id ?? null}
          // the saved text, not the reader's copy (which drops dead links)
          initialHtml={draft?.html ?? live?.html ?? fallbackHtml}
          onCancel={() => setMode("view")}
          onSaved={() => {
            refresh();
            setMode("view");
          }}
          slug={slug}
        />
      ) : children && !data?.[slug] ? (
        children
      ) : (
        <ContentHtml html={html} scenarios={slug.startsWith("training.")} />
      )}
      {isEditor && mode !== "edit" && draft && (
        <Alert
          action={
            <Button
              color="inherit"
              onClick={() => setMode("review")}
              size="small"
            >
              Review &amp; publish
            </Button>
          }
          severity="info"
          sx={{ mt: 1 }}
        >
          Draft saved {when(draft)} by {draft.changedBy ?? "someone"}, not live
          yet.
        </Alert>
      )}
      {isEditor && mode !== "edit" && (
        <Stack
          direction="row"
          justifyContent="flex-end"
          spacing={1}
          sx={{ mt: 1 }}
        >
          <Button
            disabled={!data || !versions}
            onClick={() => setMode("edit")}
            size="small"
            startIcon={<EditIcon />}
          >
            {draft ? "Edit draft" : "Edit"}
          </Button>
          <Button
            disabled={!versions}
            onClick={() => setMode("history")}
            size="small"
            startIcon={<HistoryIcon />}
          >
            History
          </Button>
        </Stack>
      )}
      {mode === "review" && draft && (
        <Dialog fullWidth maxWidth="md" onClose={() => setMode("view")} open>
          <Box sx={{ alignItems: "center", display: "flex" }}>
            <DialogTitle sx={{ flex: 1, minWidth: 0 }}>
              Review changes
            </DialogTitle>
            <HelpButton dialog="content-review" sx={{ mr: 1 }} />
          </Box>
          <DialogContent dividers>
            <ToggleButtonGroup
              exclusive
              onChange={(_, value) =>
                value !== null && setIsPreview(value === "preview")
              }
              size="small"
              sx={{ mb: 2 }}
              value={isPreview ? "preview" : "changes"}
            >
              <ToggleButton value="changes">Changes</ToggleButton>
              <ToggleButton value="preview">Preview</ToggleButton>
            </ToggleButtonGroup>
            <Typography color="text.secondary" sx={{ mb: 2 }} variant="body2">
              {isPreview ? (
                "What readers will see once this is published."
              ) : (
                <>
                  Live text → draft by {draft.changedBy ?? "someone"} (
                  {when(draft)}). <ins>Added</ins> and <del>removed</del> words
                  are marked.
                </>
              )}
            </Typography>
            <Box data-testid={isPreview ? "content-preview" : undefined}>
              <ContentHtml
                html={
                  isPreview
                    ? draft.html
                    : htmlDiff(live?.html ?? fallbackHtml, draft.html)
                }
              />
            </Box>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setMode("view")}>Close</Button>
            <Button
              color="error"
              onClick={() => act({ discard: draft.id }, "Draft discarded")}
            >
              Discard draft
            </Button>
            <Button
              onClick={() => act({ publish: draft.id }, "Published")}
              variant="contained"
            >
              Publish
            </Button>
          </DialogActions>
        </Dialog>
      )}
      {mode === "history" && versions && (
        <ContentHistory
          fallbackHtml={fallbackHtml}
          headId={draft?.id ?? live?.id ?? null}
          onClose={() => setMode("view")}
          onRestored={() => {
            refresh();
            setMode("review");
          }}
          slug={slug}
          versions={versions}
        />
      )}
    </Box>
  );
};

interface IContentHistoryProps {
  fallbackHtml: string;
  headId: number | null;
  onClose: () => void;
  onRestored: () => void;
  slug: string;
  versions: IContentVersion[];
}

// Every version, newest first, with who + when, live / draft marked.
// Restoring saves the old text as the draft, so it's reviewed and published
// like any edit and nothing is ever lost.
const ContentHistory = ({
  fallbackHtml,
  headId,
  onClose,
  onRestored,
  slug,
  versions,
}: IContentHistoryProps) => {
  const { enqueueSnackbar } = useSnackbar();
  const builtIn: IContentVersion = {
    changedBy: null,
    html: fallbackHtml,
    id: 0,
    isCurrent: !versions.some((v) => !v.isDraft && v.isCurrent),
    isDraft: false,
    publishedBy: null,
    savedAt: "",
  };
  const list = [...versions, builtIn];

  const restore = async (selected: IContentVersion) => {
    const res = await fetch(`/api/content/${slug}`, {
      body: JSON.stringify({ baseId: headId, html: selected.html }),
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
      isPickDisabled={(v) => v.isCurrent === true && v.isDraft === true}
      label={(v) => {
        const tag = v.isCurrent
          ? v.isDraft
            ? " (draft)"
            : " (live)"
          : v.isDraft
            ? " (unpublished draft)"
            : "";
        return v.id === 0
          ? {
              primary: `Built-in text${tag}`,
              secondary: "as shipped in the app",
            }
          : {
              primary: `${when(v)}${tag}`,
              secondary: `${v.changedBy ?? "unknown"}${v.publishedBy ? `, published by ${v.publishedBy}` : ""}`,
            };
      }}
      onClose={onClose}
      onPick={restore}
      pickLabel="Restore as draft"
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
  // visual diff against another version; "" = the one before it, -1 = none
  const [compareId, setCompareId] = useState<"" | number>("");
  const at = versions.indexOf(selected);
  const compare =
    compareId === ""
      ? versions[at + 1]
      : versions.find((v) => v.id === compareId);

  return (
    <Dialog fullWidth maxWidth="lg" onClose={onClose} open>
      <Box sx={{ alignItems: "center", display: "flex" }}>
        <DialogTitle sx={{ flex: 1, minWidth: 0 }}>Version history</DialogTitle>
        <HelpButton dialog="content-history" sx={{ mr: 1 }} />
      </Box>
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
          <TextField
            label="Show changes since"
            onChange={(e) =>
              setCompareId(e.target.value === "" ? "" : Number(e.target.value))
            }
            select
            size="small"
            sx={{ mb: 2, minWidth: 260 }}
            value={compareId}
          >
            <MenuItem value="">The version before it</MenuItem>
            <MenuItem value={-1}>Don&apos;t compare</MenuItem>
            {versions
              .filter((v) => v !== selected)
              .map((v) => (
                <MenuItem key={v.id} value={v.id}>
                  {label(v).primary}
                </MenuItem>
              ))}
          </TextField>
          {selected &&
            (compare ? (
              <ContentHtml
                html={htmlDiff(
                  textToHtml(compare.html),
                  textToHtml(selected.html)
                )}
              />
            ) : (
              <FormattedText text={selected.html} />
            ))}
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
