"use client";

import {
  Box,
  Button,
  Card,
  CardActions,
  CardContent,
  Checkbox,
  Container,
  FormControlLabel,
  Table,
  TableBody,
  TableCell,
  TableRow,
  Typography,
} from "@mui/material";
import { useSnackbar } from "notistack";
import { useState } from "react";
import useSWR from "swr";

import { SnackbarText } from "@/components/general/SnackbarText";
import { Hero } from "@/components/layout/Hero";
import { jsonDiff } from "@/lib/drafts";
import { fetcherGet, fetcherTrigger, publishDraft } from "@/utils/fetcher";

interface IDraft {
  after: unknown;
  before: unknown;
  by: string;
  id: number;
  label: string;
  method: string;
  path: string;
  savedAt: string;
}

const pacific = (iso: string) =>
  new Date(iso).toLocaleString("en-US", { timeZone: "America/Los_Angeles" });

// Drafts (#907, Mew 2026-11-29): every pending setup edit with what it
// changes; a FormEditor publishes (the change is then made as them, emails
// and all) or discards it.
export const Drafts = () => {
  const { enqueueSnackbar } = useSnackbar();
  const { data, error, mutate } = useSWR<IDraft[]>("/api/drafts", fetcherGet);

  // #421: drafts whose publisher unticked "email the people signed up"
  const [quiet, setQuiet] = useState<number[]>([]);

  const act = async (d: IDraft, publish: boolean) => {
    if (
      !publish &&
      !window.confirm(`Discard the draft "${d.label}"? This can't be undone.`)
    ) {
      return;
    }
    try {
      if (publish) await publishDraft(d, { notify: !quiet.includes(d.id) });
      else
        await fetcherTrigger(`/api/drafts?id=${d.id}`, {
          arg: { method: "DELETE" },
        });
      enqueueSnackbar(
        <SnackbarText>
          <strong>{d.label}</strong> {publish ? "published" : "discarded"}
        </SnackbarText>,
        { variant: "success" }
      );
    } catch (err) {
      enqueueSnackbar(<SnackbarText>{(err as Error).message}</SnackbarText>, {
        persist: true,
        variant: "error",
      });
    }
    mutate();
  };

  return (
    <>
      <Hero
        imageStyles={{
          backgroundImage: "url(/banners/desk-group.jpg)",
          backgroundSize: "cover",
        }}
        text="Drafts"
      />
      <Container component="main" sx={{ mb: 6 }}>
        <Typography sx={{ mb: 2 }}>
          Changes to shift types, positions, categories, shift times, roles,
          publishing windows and published forms wait here until a form editor
          publishes them. Until then everyone sees the published version.
        </Typography>
        {error && (
          <Typography color="error">
            Only Admins, form editors and shift editors can see drafts.
          </Typography>
        )}
        {data && !data.length && (
          <Typography color="text.secondary">Nothing waiting.</Typography>
        )}
        {data?.map((d) => {
          const rows = jsonDiff(d.before, d.after);
          return (
            <Card key={d.id} sx={{ mb: 2 }}>
              <CardContent>
                <Typography variant="h6">{d.label}</Typography>
                <Typography
                  color="text.secondary"
                  sx={{ mb: 1 }}
                  variant="body2"
                >
                  Saved by {d.by}, {pacific(d.savedAt)}
                </Typography>
                {d.method === "DELETE" ? (
                  <Typography color="error">Deletes it.</Typography>
                ) : !rows.length ? (
                  <Typography color="text.secondary">
                    Same as what&apos;s published.
                  </Typography>
                ) : (
                  <Table size="small">
                    <TableBody>
                      {rows.map((r) => (
                        <TableRow key={r.key}>
                          <TableCell
                            sx={{ width: "30%", wordBreak: "break-word" }}
                          >
                            {r.key}
                          </TableCell>
                          <TableCell sx={{ wordBreak: "break-word" }}>
                            {r.before !== null && (
                              <Box
                                component="del"
                                sx={{ bgcolor: "#fde2e1", color: "#8b1a14" }}
                              >
                                {r.before || "(empty)"}
                              </Box>
                            )}
                            {r.before !== null && r.after !== null && " → "}
                            {r.after !== null && (
                              <Box
                                component="ins"
                                sx={{
                                  bgcolor: "#dff3e0",
                                  color: "#1d5c2a",
                                  textDecoration: "none",
                                }}
                              >
                                {r.after || "(empty)"}
                              </Box>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
              {d.method === "PATCH" &&
                /^\/api\/shifts\/(types|positions)\/\d+$/.test(d.path) &&
                rows.some((r) => /(^|\.)details$/.test(r.key)) && (
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={!quiet.includes(d.id)}
                        onChange={(e) =>
                          setQuiet(
                            e.target.checked
                              ? quiet.filter((id) => id !== d.id)
                              : [...quiet, d.id]
                          )
                        }
                      />
                    }
                    label="Email people signed up for upcoming shifts that the description changed"
                    sx={{ mx: 1 }}
                  />
                )}
              <CardActions>
                <Button onClick={() => act(d, true)} variant="contained">
                  Publish
                </Button>
                <Button color="error" onClick={() => act(d, false)}>
                  Discard
                </Button>
              </CardActions>
            </Card>
          );
        })}
      </Container>
    </>
  );
};
