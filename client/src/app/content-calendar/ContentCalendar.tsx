"use client";

import {
  Button,
  Chip,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Link,
  MenuItem,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import { useSnackbar } from "notistack";
import { useState } from "react";
import useSWR from "swr";

import { SnackbarText } from "@/components/general/SnackbarText";
import { useConfirm } from "@/components/general/useConfirm";
import { Hero } from "@/components/layout/Hero";
import type { ICalendarEntry } from "@/lib/contentCalendar.logic";
import { fetcherGet, fetcherTrigger } from "@/utils/fetcher";

// #850 (Mew 11/27): every piece of yearly text with an owner, an "update by"
// date, a release date and a status. Owners get an email a week before and
// on the day. An entry tied to a checklist item hides it until release (#469).
interface IData {
  entries: ICalendarEntry[];
  people: { name: string; shiftboardId: number }[];
  year: number;
}
const STATUS = {
  draft: { color: "info", label: "Draft" },
  published: { color: "success", label: "Published" },
  review: { color: "warning", label: "In review" },
  todo: { color: "default", label: "To do" },
} as const;
type Draft = Partial<ICalendarEntry>;

export const ContentCalendar = () => {
  const [year, setYear] = useState(new Date().getFullYear() + 1);
  const { data, error, mutate } = useSWR<IData>(
    `/api/content-calendar?year=${year}`,
    fetcherGet,
    { shouldRetryOnError: false }
  );
  const [edit, setEdit] = useState<Draft | null>(null);
  const [problem, setProblem] = useState("");
  const { confirm, confirmDialog } = useConfirm();
  const { enqueueSnackbar } = useSnackbar();

  const send = async (method: string, url: string, body?: object) => {
    setProblem("");
    try {
      await fetcherTrigger(url, { arg: { body, method } });
      await mutate();
      return true;
    } catch {
      setProblem("That didn't save. Check the fields and try again.");
      return false;
    }
  };
  const save = async () => {
    if (!edit) return;
    const { entryId, ownerName: _ownerName, ...fields } = edit;
    void _ownerName;
    const ok = entryId
      ? await send("PATCH", `/api/content-calendar?id=${entryId}`, fields)
      : await send("POST", "/api/content-calendar", { ...fields, year });
    if (ok) setEdit(null);
  };
  // UX-06: ask with what is saved, not what is half-typed in the dialog
  const askDelete = () => {
    const saved = data?.entries.find((e) => e.entryId === edit?.entryId);
    if (!saved) return;
    confirm({
      body: (
        <>
          Delete <strong>{saved.title}</strong> from the {year} calendar? There
          is no undo.
          {saved.checklistItem &&
            ` The checklist item “${saved.checklistItem}” stops being hidden.`}
        </>
      ),
      confirmLabel: "Delete entry",
      onConfirm: async () => {
        if (
          await send("DELETE", `/api/content-calendar?id=${saved.entryId}`)
        ) {
          setEdit(null);
          enqueueSnackbar(
            <SnackbarText>
              <strong>{saved.title}</strong> deleted
            </SnackbarText>,
            { variant: "success" }
          );
        }
      },
      title: "Delete entry",
    });
  };
  const field = (key: keyof Draft, label: string, extra = {}) => (
    <TextField
      label={label}
      onChange={(event) =>
        setEdit({ ...edit, [key]: event.target.value || null })
      }
      value={edit?.[key] ?? ""}
      {...extra}
    />
  );

  return (
    <>
      <Hero
        imageStyles={{
          backgroundImage: "url(/banners/desk-group.jpg)",
          backgroundSize: "cover",
        }}
        text="Content calendar"
      />
      <Container component="main" sx={{ mb: 6 }}>
        {error ? (
          <Typography>
            Only content editors, form editors and Admins use the calendar.
          </Typography>
        ) : (
          <>
            <Stack direction="row" flexWrap="wrap" gap={2} sx={{ mb: 2 }}>
              <TextField
                label="Year"
                onChange={(event) => setYear(Number(event.target.value))}
                type="number"
                value={year}
              />
              <Button
                onClick={() => setEdit({ status: "todo" })}
                variant="contained"
              >
                Add entry
              </Button>
              <Button
                onClick={() =>
                  send("POST", "/api/content-calendar", { rollover: year })
                }
                variant="outlined"
              >
                Copy {year} to {year + 1}
              </Button>
            </Stack>
            {problem && <Typography color="error">{problem}</Typography>}
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Update by</TableCell>
                  <TableCell>Release</TableCell>
                  <TableCell>What</TableCell>
                  <TableCell>Owner</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell />
                </TableRow>
              </TableHead>
              <TableBody>
                {data?.entries.map((e) => (
                  <TableRow key={e.entryId}>
                    <TableCell>{e.updateBy ?? "—"}</TableCell>
                    <TableCell>{e.releaseAt ?? "—"}</TableCell>
                    <TableCell>
                      {e.link ? <Link href={e.link}>{e.title}</Link> : e.title}
                      {e.checklistItem && (
                        <Typography color="text.secondary" variant="body2">
                          Hides checklist item “{e.checklistItem}” until release
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell>{e.ownerName ?? "—"}</TableCell>
                    <TableCell>
                      <Chip
                        color={STATUS[e.status].color}
                        label={STATUS[e.status].label}
                        size="small"
                      />
                    </TableCell>
                    <TableCell>
                      <Button onClick={() => setEdit(e)} size="small">
                        Edit
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {data && !data.entries.length && (
              <Typography sx={{ mt: 2 }}>Nothing for {year} yet.</Typography>
            )}
          </>
        )}
      </Container>
      <Dialog fullWidth onClose={() => setEdit(null)} open={Boolean(edit)}>
        <DialogTitle>{edit?.entryId ? "Edit entry" : "Add entry"}</DialogTitle>
        <DialogContent>
          <Stack gap={2} sx={{ pt: 1 }}>
            {field("title", "What")}
            {field("link", "Page in the app (e.g. /forms)")}
            <TextField
              label="Owner"
              onChange={(event) =>
                setEdit({
                  ...edit,
                  ownerId: Number(event.target.value) || null,
                })
              }
              select
              value={edit?.ownerId ?? ""}
            >
              <MenuItem value="">Nobody yet</MenuItem>
              {data?.people.map((p) => (
                <MenuItem key={p.shiftboardId} value={p.shiftboardId}>
                  {p.name}
                </MenuItem>
              ))}
            </TextField>
            {field("updateBy", "Update by", {
              slotProps: { inputLabel: { shrink: true } },
              type: "date",
            })}
            {field("releaseAt", "Release (YYYY-MM-DD HH:mm, Pacific)")}
            {field("checklistItem", "Checklist item to hide until release")}
            <TextField
              label="Status"
              onChange={(event) =>
                setEdit({
                  ...edit,
                  status: event.target.value as ICalendarEntry["status"],
                })
              }
              select
              value={edit?.status ?? "todo"}
            >
              {Object.entries(STATUS).map(([value, { label }]) => (
                <MenuItem key={value} value={value}>
                  {label}
                </MenuItem>
              ))}
            </TextField>
            {field("notes", "Notes", { minRows: 2, multiline: true })}
          </Stack>
        </DialogContent>
        <DialogActions>
          {edit?.entryId && (
            <Button color="error" onClick={askDelete}>
              Delete
            </Button>
          )}
          <Button onClick={() => setEdit(null)}>Cancel</Button>
          <Button disabled={!edit?.title} onClick={save} variant="contained">
            Save
          </Button>
        </DialogActions>
      </Dialog>
      {confirmDialog}
    </>
  );
};
