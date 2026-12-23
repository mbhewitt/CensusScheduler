"use client";

import {
  Alert,
  Box,
  Button,
  Chip,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  List,
  ListItemButton,
  ListItemText,
  Stack,
  Switch,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import { useState } from "react";
import useSWR from "swr";

import { ReaderPreview } from "@/app/help-editing/ReaderPreview";
import { EditableContent } from "@/components/content/EditableContent";
import { ContentHtml } from "@/components/general/FormattedText";
import { ErrorPage } from "@/components/general/ErrorPage";
import { Loading } from "@/components/general/Loading";
import { HelpButton } from "@/components/help/HelpButton";
import { Hero } from "@/components/layout/Hero";
import { useReadOnly } from "@/hooks/useReadOnly";
import type { HelpState } from "@/lib/help.logic";
import { fetcherGet } from "@/utils/fetcher";

interface IVersion {
  changedBy: null | string;
  html: string;
  publishedBy: null | string;
  savedAt: string;
}
interface IHelpRow {
  brokenLinks: string[];
  builtin: string;
  draft: IVersion | null;
  isOrphan: boolean;
  published: IVersion | null;
  seenBy: string;
  slug: string;
  state: HelpState;
  title: string;
  topic: string;
  when?: string;
  who?: string;
}

const STATE_LABEL: Record<HelpState, string> = {
  builtin: "Built-in text",
  builtin_changed: "Built-in text changed: compare",
  edited: "Edited",
  not_compared: "Edited: compare once",
};
const needsCompare = (r: IHelpRow) =>
  !r.isOrphan &&
  (r.state === "builtin_changed" || r.state === "not_compared");
const needsLook = (r: IHelpRow) =>
  needsCompare(r) || r.isOrphan || r.brokenLinks.length > 0 || r.draft !== null;

const Status = ({ row }: { row: IHelpRow }) => (
  <Stack direction="row" flexWrap="wrap" gap={0.5} sx={{ mt: 0.5 }}>
    <Chip
      color={needsCompare(row) ? "warning" : "default"}
      component="span"
      label={row.isOrphan ? "Not shown anywhere" : STATE_LABEL[row.state]}
      size="small"
    />
    {row.draft && (
      <Chip color="info" component="span" label="Draft open" size="small" />
    )}
    {row.brokenLinks.length > 0 && (
      <Chip color="error" component="span" label="Dead link" size="small" />
    )}
  </Stack>
);

// Every help section in one place: what's edited, what needs a person, and the
// same draft / publish / history tools as the "?" window.
export const HelpEditing = () => {
  const { data, error, mutate } = useSWR<IHelpRow[]>(
    "/api/help-editing",
    fetcherGet
  );
  const [openSlug, setOpenSlug] = useState<null | string>(null);
  const [isOnlyNeeding, setIsOnlyNeeding] = useState(false);
  const [search, setSearch] = useState("");
  const { readOnly } = useReadOnly();
  const theme = useTheme();
  const isPhone = useMediaQuery(theme.breakpoints.down("sm"));

  if (error) return <ErrorPage />;
  if (!data) return <Loading />;

  const row = data.find((r) => r.slug === openSlug);
  const rows = data.filter(
    (r) =>
      (!isOnlyNeeding || needsLook(r)) &&
      r.title.toLowerCase().includes(search.toLowerCase())
  );
  const close = () => {
    setOpenSlug(null);
    mutate();
  };
  const markCompared = async (slug: string) => {
    await fetch(`/api/content/${slug}`, {
      body: JSON.stringify({ reviewed: true }),
      method: "POST",
    });
    mutate();
  };

  return (
    <>
      <Hero
        imageStyles={{
          backgroundImage: "url(/banners/desk-group.jpg)",
          backgroundSize: "cover",
        }}
        text="Help text"
      />
      <Container component="main" sx={{ mb: 6 }}>
        {readOnly && (
          <Alert severity="warning" sx={{ mb: 2 }}>
            This copy of the app is read-only, so help can&apos;t be changed
            here. During the event, edit it at CensusLab.
          </Alert>
        )}
        <Typography sx={{ mb: 2 }}>
          The text behind the ? buttons. Edits are saved as a draft and readers
          keep the current words until someone publishes it. Published words
          stay in place when a new release changes the built-in text; those
          sections are marked here so a person can compare the two.
        </Typography>
        <Stack
          alignItems="center"
          direction="row"
          flexWrap="wrap"
          gap={2}
          sx={{ mb: 1 }}
        >
          <TextField
            label="Find a section"
            onChange={(e) => setSearch(e.target.value)}
            size="small"
            value={search}
          />
          <FormControlLabel
            control={
              <Switch
                checked={isOnlyNeeding}
                onChange={(e) => setIsOnlyNeeding(e.target.checked)}
              />
            }
            label={`Needs a look (${data.filter(needsLook).length})`}
          />
        </Stack>
        <List>
          {rows.map((r) => (
            <ListItemButton
              divider
              key={r.slug}
              onClick={() => setOpenSlug(r.slug)}
            >
              <ListItemText
                primary={r.title}
                secondary={
                  <>
                    Seen by: {r.seenBy}
                    {r.published &&
                      `. Published ${r.published.savedAt.slice(0, 16)} by ${r.published.publishedBy ?? "someone"}`}
                    <Status row={r} />
                  </>
                }
                slotProps={{ secondary: { component: "div" } }}
              />
            </ListItemButton>
          ))}
        </List>
        {rows.length === 0 && <Typography>No sections match.</Typography>}
      </Container>
      {row && (
        <Dialog
          fullScreen={isPhone}
          fullWidth
          maxWidth="lg"
          onClose={close}
          open
        >
          <DialogTitle
            sx={{ alignItems: "center", display: "flex", gap: 1 }}
          >
            <Box sx={{ flex: 1, minWidth: 0 }}>{row.title}</Box>
            <HelpButton dialog="help-section" />
          </DialogTitle>
          <DialogContent dividers>
            <Typography color="text.secondary" sx={{ mb: 2 }} variant="body2">
              Seen by: {row.seenBy}
            </Typography>
            {row.brokenLinks.length > 0 && (
              <Alert severity="error" sx={{ mb: 2 }}>
                Links that no longer lead anywhere (readers see plain words):{" "}
                {row.brokenLinks.join(", ")}
              </Alert>
            )}
            {needsCompare(row) && row.published && (
              <Box sx={{ mb: 3 }}>
                <Alert severity="warning" sx={{ mb: 2 }}>
                  Readers still see the published words. Copy over anything
                  new from the built-in text, publish, then mark this compared.
                  <Button
                    color="inherit"
                    onClick={() => markCompared(row.slug)}
                    size="small"
                    sx={{ display: "block", mt: 1 }}
                    variant="outlined"
                  >
                    I have compared them
                  </Button>
                </Alert>
                <Box
                  sx={{
                    display: "grid",
                    gap: 2,
                    gridTemplateColumns: { md: "1fr 1fr", xs: "1fr" },
                  }}
                >
                  <Box data-testid="published-text">
                    <Typography variant="overline">Published words</Typography>
                    <ContentHtml html={row.published.html} />
                  </Box>
                  <Box data-testid="builtin-text">
                    <Typography variant="overline">
                      Built-in text in this release
                    </Typography>
                    <ContentHtml html={row.builtin} />
                  </Box>
                </Box>
              </Box>
            )}
            <Typography variant="overline">Readers see</Typography>
            <EditableContent fallbackHtml={row.builtin} slug={row.slug} />
            {!row.isOrphan && (
              <Box sx={{ mt: 3 }}>
                <Typography component="p" variant="overline">
                  The whole topic as a reader would get it, drafts included
                </Typography>
                <ReaderPreview
                  key={row.topic}
                  versions={data
                    .filter((r) => r.topic === row.topic)
                    .map((r) => ({
                      html: r.draft?.html ?? r.published?.html ?? r.builtin,
                      slug: r.slug,
                      when: r.when,
                      who: r.who,
                    }))}
                />
              </Box>
            )}
          </DialogContent>
          <DialogActions>
            <Button onClick={close}>Close</Button>
          </DialogActions>
        </Dialog>
      )}
    </>
  );
};
