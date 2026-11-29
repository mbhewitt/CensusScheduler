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
import parse, {
  type DOMNode,
  domToReact,
  Element,
  type HTMLReactParserOptions,
} from "html-react-parser";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useSnackbar } from "notistack";
import { useContext, useState } from "react";
import useSWR from "swr";

import type { IContentVersion } from "@/components/content/ContentEditor";
import { OfflineLink } from "@/components/general/OfflineLink";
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

const textOf = (nodes: DOMNode[]): string =>
  nodes
    .map((n) =>
      n.type === "text"
        ? (n as unknown as { data: string }).data
        : n instanceof Element
          ? textOf(n.children as DOMNode[])
          : ""
    )
    .join("");

// External links go through OfflineLink (new tab + icon off playa, "email me
// this link" on the offline tablets); in-app links use next/link.
const parseOptions: HTMLReactParserOptions = {
  replace: (node) => {
    if (!(node instanceof Element) || node.name !== "a") return;
    const href = node.attribs.href ?? "";
    if (/^https?:\/\//i.test(href)) {
      return (
        <OfflineLink
          asMuiLink
          href={href}
          label={textOf(node.children as DOMNode[])}
        />
      );
    }
    if (href.startsWith("/")) {
      return (
        <Link href={href}>
          {domToReact(node.children as DOMNode[], parseOptions)}
        </Link>
      );
    }
  },
};

// Stored HTML was sanitized on save (lib/content.ts).
export const ContentHtml = ({ html }: { html: string }) => (
  <Box
    sx={{
      "& > :first-of-type": { mt: 0 },
      "& > :last-child": { mb: 0 },
      "& h2": { mb: 1, mt: 2, typography: "h5" },
      "& h3": { mb: 1, mt: 2, typography: "h6" },
      "& p": { mb: 1, mt: 0 },
      "& table": { borderCollapse: "collapse" },
      "& td, & th": { border: 1, borderColor: "divider", p: 0.5 },
    }}
  >
    {parse(html, parseOptions)}
  </Box>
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
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const selected = list.find((v) => v.id === selectedId) ?? list[0];

  const restore = async () => {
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
    <Dialog fullWidth maxWidth="lg" onClose={onClose} open>
      <DialogTitle>Version history</DialogTitle>
      <DialogContent dividers sx={{ display: "flex", gap: 2 }}>
        <List dense sx={{ flex: "0 0 240px", overflowY: "auto" }}>
          {list.map((v) => (
            <ListItemButton
              key={v.id}
              onClick={() => setSelectedId(v.id)}
              selected={v.id === selected.id}
            >
              <ListItemText
                primary={
                  v.id === 0
                    ? "Built-in text"
                    : `${v.savedAt.slice(0, 16)}${v.id === currentId ? " (current)" : ""}`
                }
                secondary={
                  v.id === 0
                    ? "as shipped in the app"
                    : (v.changedBy ?? "unknown")
                }
              />
            </ListItemButton>
          ))}
        </List>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <ContentHtml html={selected.html} />
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
        <Button
          disabled={
            selected.id === currentId ||
            (selected.id === 0 && currentId === null)
          }
          onClick={restore}
          variant="contained"
        >
          Restore this version
        </Button>
      </DialogActions>
    </Dialog>
  );
};
