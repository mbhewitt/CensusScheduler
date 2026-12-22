"use client";

import { Alert, Box, Button, Stack, Typography } from "@mui/material";
import { type RichTextEditorRef } from "mui-tiptap";
import { useEffect, useRef, useState } from "react";

import { RichEditor } from "@/components/content/RichTextField";
import { useUnsavedChangesWarning } from "@/hooks/useUnsavedChangesWarning";
import { checkCopy, type ICopyIssue } from "@/lib/styleCheck";

export interface IContentVersion {
  changedBy: string | null;
  html: string;
  id: number;
  // op_content only (#795 drafts); shift-type history leaves them out
  isCurrent?: boolean;
  isDraft?: boolean;
  publishedBy?: string | null;
  savedAt: string;
}
interface IContentEditorProps {
  baseId: number | null;
  initialHtml: string;
  onCancel: () => void;
  onSaved: () => void;
  slug: string;
}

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
// volunteers never download the editor.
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
  // UX-09: leaving the page mid-edit asks first
  const [isDirty, setIsDirty] = useState(false);
  useUnsavedChangesWarning(isDirty);
  // the version this save is "on top of"; moves forward after a conflict
  const [base, setBase] = useState(baseId);
  // #873 c: grammar + BM style issues; each must be fixed or ignored to save
  const [issues, setIssues] = useState<ICopyIssue[]>([]);
  const [ignored, setIgnored] = useState<Set<string>>(new Set());
  const recheck = (skip = ignored) => {
    const found = checkCopy(rteRef.current?.editor?.getText() ?? "").filter(
      (i) => !skip.has(i.id)
    );
    setIssues(found);
    return found;
  };
  // replace the first occurrence inside one text run, keeping its formatting.
  // ponytail: a match split across formatting can't be fixed here; edit by
  // hand or Ignore.
  const fix = ({ match, suggestion = "" }: ICopyIssue) => {
    const editor = rteRef.current?.editor;
    if (!editor) return;
    let at = -1;
    editor.state.doc.descendants((node, pos) => {
      if (at >= 0) return false;
      const i = node.isText ? (node.text ?? "").indexOf(match) : -1;
      if (i >= 0) at = pos + i;
      return at < 0;
    });
    if (at >= 0) {
      editor.view.dispatch(
        editor.state.tr.insertText(suggestion, at, at + match.length)
      );
    }
    recheck();
  };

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
      <RichEditor
        content={initialHtml}
        onUpdate={() => setIsDirty(true)}
        ref={rteRef}
      />
      {issues.length > 0 && (
        <Alert severity="info" sx={{ mt: 1 }}>
          <Typography variant="body2" sx={{ mb: 0.5 }}>
            Fix or ignore each of these, then Save draft:
          </Typography>
          {issues.map((issue) => (
            <Stack
              alignItems="center"
              direction="row"
              key={issue.id}
              spacing={1}
            >
              <Typography sx={{ flexGrow: 1 }} variant="body2">
                {issue.kind === "style" ? "Style" : "Grammar"}: {issue.message}{" "}
                (&ldquo;{issue.match.trim() || "␣"}&rdquo;)
              </Typography>
              {issue.suggestion !== undefined && (
                <Button onClick={() => fix(issue)} size="small">
                  Fix
                </Button>
              )}
              <Button
                onClick={() => {
                  const next = new Set(ignored).add(issue.id);
                  setIgnored(next);
                  recheck(next);
                }}
                size="small"
              >
                Ignore
              </Button>
            </Stack>
          ))}
        </Alert>
      )}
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
          onClick={() => {
            if (recheck().length === 0) save(base);
          }}
          variant="contained"
        >
          Save draft
        </Button>
      </Stack>
    </Box>
  );
};

export default ContentEditor;
