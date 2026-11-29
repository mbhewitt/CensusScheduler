"use client";

import { Alert, Box, Button, Stack } from "@mui/material";
import { Highlight } from "@tiptap/extension-highlight";
import { TableKit } from "@tiptap/extension-table";
import { TextAlign } from "@tiptap/extension-text-align";
import { TextStyleKit } from "@tiptap/extension-text-style";
import StarterKit from "@tiptap/starter-kit";
import {
  LinkBubbleMenu,
  LinkBubbleMenuHandler,
  MenuButtonAddTable,
  MenuButtonBold,
  MenuButtonBulletedList,
  MenuButtonEditLink,
  MenuButtonHighlightColor,
  MenuButtonIndent,
  MenuButtonItalic,
  MenuButtonOrderedList,
  MenuButtonRedo,
  MenuButtonRemoveFormatting,
  MenuButtonTextColor,
  MenuButtonUnderline,
  MenuButtonUndo,
  MenuButtonUnindent,
  MenuControlsContainer,
  MenuDivider,
  MenuSelectFontSize,
  MenuSelectHeading,
  MenuSelectTextAlign,
  RichTextEditor,
  type RichTextEditorRef,
  TableBubbleMenu,
} from "mui-tiptap";
import { useEffect, useRef, useState } from "react";

export interface IContentVersion {
  changedBy: string | null;
  html: string;
  id: number;
  savedAt: string;
}
interface IContentEditorProps {
  baseId: number | null;
  initialHtml: string;
  onCancel: () => void;
  onSaved: () => void;
  slug: string;
}

const extensions = [
  StarterKit.configure({ link: { openOnClick: false } }),
  TextStyleKit,
  Highlight.configure({ multicolor: true }),
  TextAlign.configure({ types: ["heading", "paragraph"] }),
  TableKit.configure({ table: { resizable: true } }),
  LinkBubbleMenuHandler,
];

const putContent = (slug: string, html: string, baseId: number | null) =>
  fetch(`/api/content/${slug}`, {
    body: JSON.stringify({ baseId, html }),
    method: "PUT",
  });
const heartbeat = (slug: string, editing: boolean) =>
  fetch(`/api/content/${slug}`, {
    body: JSON.stringify({ editing }),
    keepalive: true,
    method: "POST",
  })
    .then((r) => (r.ok ? r.json() : { others: [] }))
    .catch(() => ({ others: [] }));

// Edit mode for one section of app copy (#795 / #873). Loaded on demand so
// volunteers never download the editor. Spelling underlines come from the
// browser's own spellcheck (phase c adds grammar + BM style).
const ContentEditor = ({
  baseId,
  initialHtml,
  onCancel,
  onSaved,
  slug,
}: IContentEditorProps) => {
  const rteRef = useRef<RichTextEditorRef>(null);
  const [others, setOthers] = useState<{ name: string; since: string }[]>([]);
  const [conflict, setConflict] = useState<IContentVersion | null>(null);
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  // the version this save is "on top of"; moves forward after a conflict
  const [base, setBase] = useState(baseId);

  // "X is editing" heartbeat while this section is open
  useEffect(() => {
    const beat = () =>
      heartbeat(slug, true).then(({ others }) => setOthers(others));
    beat();
    const timer = setInterval(beat, 30_000);
    return () => {
      clearInterval(timer);
      heartbeat(slug, false);
    };
  }, [slug]);

  const save = async (against: number | null) => {
    const html = rteRef.current?.editor?.getHTML() ?? "";
    setIsSaving(true);
    setError("");
    try {
      const res = await putContent(slug, html, against);
      const data = await res.json().catch(() => null);
      if (res.status === 409) {
        setConflict(data?.current ?? null);
        return;
      }
      if (!res.ok) {
        setError(data?.message ?? `Save failed (${res.status})`);
        return;
      }
      onSaved();
    } catch {
      setError("Save failed. Check your connection and try again.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Box>
      {others.length > 0 && (
        <Alert severity="warning" sx={{ mb: 1 }}>
          {others
            .map(
              (o) =>
                `${o.name} is editing (since ${new Date(o.since).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/Los_Angeles" })})`
            )
            .join("; ")}
          . If you both save, the second save will be asked to merge.
        </Alert>
      )}
      {conflict && (
        <Alert
          action={
            <Stack direction="row" spacing={1}>
              <Button
                color="inherit"
                onClick={() => {
                  rteRef.current?.editor?.commands.setContent(conflict.html);
                  setBase(conflict.id);
                  setConflict(null);
                }}
                size="small"
              >
                Load theirs
              </Button>
              <Button
                color="inherit"
                disabled={isSaving}
                onClick={() => {
                  setBase(conflict.id);
                  setConflict(null);
                  save(conflict.id);
                }}
                size="small"
              >
                Save mine anyway
              </Button>
            </Stack>
          }
          severity="error"
          sx={{ mb: 1 }}
        >
          {conflict.changedBy ?? "Someone"} saved this section at{" "}
          {conflict.savedAt?.slice(0, 16)} (Pacific) after you opened it. Your
          edits are still here.
        </Alert>
      )}
      {error && (
        <Alert severity="error" sx={{ mb: 1 }}>
          {error}
        </Alert>
      )}
      <RichTextEditor
        content={initialHtml}
        editorProps={{ attributes: { spellcheck: "true" } }}
        extensions={extensions}
        immediatelyRender={false}
        ref={rteRef}
        renderControls={() => (
          <MenuControlsContainer>
            <MenuSelectHeading />
            <MenuSelectFontSize />
            <MenuDivider />
            <MenuButtonBold />
            <MenuButtonItalic />
            <MenuButtonUnderline />
            <MenuButtonTextColor />
            <MenuButtonHighlightColor />
            <MenuDivider />
            <MenuSelectTextAlign />
            <MenuButtonBulletedList />
            <MenuButtonOrderedList />
            <MenuButtonIndent />
            <MenuButtonUnindent />
            <MenuDivider />
            <MenuButtonEditLink />
            <MenuButtonAddTable />
            <MenuButtonRemoveFormatting />
            <MenuDivider />
            <MenuButtonUndo />
            <MenuButtonRedo />
          </MenuControlsContainer>
        )}
        shouldRerenderOnTransaction
      >
        {() => (
          <>
            <LinkBubbleMenu />
            <TableBubbleMenu />
          </>
        )}
      </RichTextEditor>
      <Stack
        direction="row"
        justifyContent="flex-end"
        spacing={1}
        sx={{ mt: 1 }}
      >
        <Button disabled={isSaving} onClick={onCancel}>
          Cancel
        </Button>
        <Button
          disabled={isSaving || !!conflict}
          onClick={() => save(base)}
          variant="contained"
        >
          Save
        </Button>
      </Stack>
    </Box>
  );
};

export default ContentEditor;
