"use client";

import {
  CheckCircle as CheckCircleIcon,
  Download as DownloadIcon,
  Email as EmailIcon,
  Lock as LockIcon,
  UploadFile as UploadFileIcon,
} from "@mui/icons-material";
import {
  Alert,
  Box,
  Button,
  Chip,
  Container,
  IconButton,
  Link as MuiLink,
  MenuItem,
  Paper,
  Select,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import Link from "next/link";
import { enqueueSnackbar } from "notistack";
import { useEffect, useRef, useState } from "react";
import useSWR, { useSWRConfig } from "swr";

import { Hero } from "@/components/layout/Hero";
import { ErrorPage } from "@/components/general/ErrorPage";
import { Loading } from "@/components/general/Loading";
import type {
  IResSapPeople,
  IResSapPool,
  ISapPerson,
} from "@/components/types/sap";
import { downloadCsv } from "@/utils/csv";
import { fetcherGet } from "@/utils/fetcher";

const PEOPLE_URL = "/api/saps/people";
const POOL_URL = "/api/saps";
// #582: how often to pick up other admins' changes while the page is open.
const REFRESH_MS = 150_000;

// Stable key for per-row UI state (volunteers keyed by id, off-book by email).
const rowKey = (p: ISapPerson) =>
  p.shiftboardId != null ? `v${p.shiftboardId}` : `e${p.email}`;

const targetBody = (p: ISapPerson) =>
  p.shiftboardId != null ? { shiftboardId: p.shiftboardId } : { email: p.email };

// #652: a pass dated on or after the first shift that earns it gets them in too
// late (usually because they signed up for an earlier shift after assigning).
const isLate = (p: ISapPerson) =>
  Boolean(
    p.assignment &&
      p.firstShiftDate &&
      p.assignment.sapDate >= p.firstShiftDate,
  );

async function readError(res: Response): Promise<string> {
  try {
    const j = await res.json();
    return j.message ?? `Request failed (${res.status})`;
  } catch {
    return `Request failed (${res.status})`;
  }
}

export const Saps = () => {
  const { mutate } = useSWRConfig();
  const refresh = () => {
    mutate(PEOPLE_URL);
    mutate(POOL_URL);
  };

  const { data: peopleData, error: peopleError } = useSWR<IResSapPeople>(
    PEOPLE_URL,
    fetcherGet,
  );
  const { data: poolData } = useSWR<IResSapPool>(POOL_URL, fetcherGet);

  // Per-row chosen date in the dropdown (defaults to "auto").
  const [dateChoice, setDateChoice] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<Record<string, boolean>>({});
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [offbookEmail, setOffbookEmail] = useState("");
  const [offbookName, setOffbookName] = useState("");
  // Rows the admin has unlocked for reassignment (received SAP burns on the
  // next assign, server-side).
  const [unlocked, setUnlocked] = useState<Record<string, boolean>>({});
  // Per-row Notes: local draft (so typing isn't clobbered by SWR refetch) plus
  // a per-row debounce timer so we save-as-you-type without a request/keystroke.
  const [notesDraft, setNotesDraft] = useState<Record<string, string>>({});
  const notesTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  // #582: poll so admins see each other's notes/dates, but skip a tick while
  // someone is typing/choosing (focus in any field or open menu), a note save
  // is pending, or an upload is running — never yank a value mid-edit.
  const notesFocusKey = useRef<string | null>(null);
  useEffect(() => {
    const id = setInterval(() => {
      const isEditing = document.activeElement?.closest(
        'input, textarea, select, [role="combobox"], [role="listbox"], [role="menu"]',
      );
      if (
        document.hidden ||
        uploading ||
        isEditing ||
        Object.keys(notesTimers.current).length
      )
        return;
      mutate(PEOPLE_URL);
      mutate(POOL_URL);
    }, REFRESH_MS);
    return () => clearInterval(id);
  }, [mutate, uploading]);

  if (peopleError) return <ErrorPage />;
  if (!peopleData) return <Loading />;

  const { availableDates, people, burnYear } = peopleData;

  const late = people.filter(isLate);
  const downloadLate = () =>
    downloadCsv(`sap-dates-too-late-${burnYear}.csv`, [
      ["name", "world_name", "first_shift", "sap_date", "sap_status"],
      ...late.map((p) => [
        p.name,
        p.worldName,
        p.firstShiftDate,
        p.assignment!.sapDate,
        p.assignment!.status === "received" ? "delivered" : "assigned",
      ]),
    ]);

  const setRowBusy = (key: string, value: boolean) =>
    setBusy((b) => ({ ...b, [key]: value }));

  // upload ----------------------------------------------------------------
  const handleUpload = async (file: File) => {
    setUploading(true);
    try {
      const body = new FormData();
      body.append("file", file);
      const res = await fetch("/api/saps/upload", { method: "POST", body });
      if (!res.ok) {
        enqueueSnackbar(await readError(res), { variant: "error" });
        return;
      }
      const j = await res.json();
      const quarantined = j.quarantined?.length ?? 0;
      enqueueSnackbar(
        `Ingested ${j.ingested}, ${j.duplicates} duplicate(s)` +
          (quarantined ? `, ${quarantined} unreadable page(s)` : ""),
        { variant: quarantined ? "warning" : "success" },
      );
      refresh();
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  // assign / unassign -----------------------------------------------------
  const handleAssignToggle = async (p: ISapPerson, checked: boolean) => {
    const key = rowKey(p);
    setRowBusy(key, true);
    try {
      if (checked) {
        const date = dateChoice[key] ?? p.dateOverride ?? "auto";
        const res = await fetch("/api/saps/assign", {
          method: "POST",
          body: JSON.stringify({ ...targetBody(p), date }),
        });
        if (!res.ok) {
          enqueueSnackbar(await readError(res), { variant: "error" });
          return;
        }
      } else {
        const res = await fetch("/api/saps/assign", {
          method: "DELETE",
          body: JSON.stringify(targetBody(p)),
        });
        if (!res.ok) {
          enqueueSnackbar(await readError(res), { variant: "error" });
          return;
        }
      }
      setUnlocked((u) => ({ ...u, [key]: false }));
      refresh();
    } finally {
      setRowBusy(key, false);
    }
  };

  // Persist the SAP-date dropdown choice so it survives between sessions.
  const handleDateChoice = async (p: ISapPerson, value: string) => {
    const key = rowKey(p);
    setDateChoice((d) => ({ ...d, [key]: value }));
    const res = await fetch("/api/saps/date-choice", {
      method: "POST",
      body: JSON.stringify({
        ...targetBody(p),
        date: value === "auto" ? null : value,
      }),
    });
    if (!res.ok) {
      enqueueSnackbar(await readError(res), { variant: "error" });
    }
    mutate(PEOPLE_URL);
  };

  // Once a note is saved and the field is unfocused, refetch and drop the
  // local draft so later refreshes can show other admins' edits (#582).
  const settleNotes = async (key: string) => {
    await mutate(PEOPLE_URL);
    setNotesDraft((d) => {
      const { [key]: _drop, ...rest } = d;
      return rest;
    });
  };

  // Per-person note, saved as you type (debounced). No SWR refetch on save so
  // the field keeps focus/cursor; the local draft is the source of truth while
  // editing.
  const handleNotesChange = (p: ISapPerson, value: string) => {
    const key = rowKey(p);
    setNotesDraft((d) => ({ ...d, [key]: value }));
    clearTimeout(notesTimers.current[key]);
    const timer = setTimeout(async () => {
      const res = await fetch("/api/saps/notes", {
        method: "POST",
        body: JSON.stringify({ ...targetBody(p), notes: value }),
      });
      if (notesTimers.current[key] === timer) delete notesTimers.current[key];
      if (!res.ok) {
        enqueueSnackbar(await readError(res), { variant: "error" });
      } else if (notesFocusKey.current !== key) {
        settleNotes(key);
      }
    }, 600);
    notesTimers.current[key] = timer;
  };

  // download (issue) — POST flips to received + streams the PDF -----------
  const handleDownload = async (p: ISapPerson) => {
    if (!p.assignment) return;
    const key = rowKey(p);
    setRowBusy(key, true);
    try {
      const res = await fetch(`/api/saps/${p.assignment.sapId}/issue`, {
        method: "POST",
      });
      if (!res.ok) {
        enqueueSnackbar(await readError(res), { variant: "error" });
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `SAP_${p.assignment.sapDate}_${p.assignment.ticketId ?? p.assignment.sapId}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      refresh();
    } finally {
      setRowBusy(key, false);
    }
  };

  const handleEmail = async (p: ISapPerson) => {
    if (!p.assignment) return;
    const key = rowKey(p);
    setRowBusy(key, true);
    try {
      const res = await fetch(`/api/saps/${p.assignment.sapId}/email`, {
        method: "POST",
      });
      if (!res.ok) {
        enqueueSnackbar(await readError(res), { variant: "error" });
        return;
      }
      enqueueSnackbar("SAP queued for email", { variant: "success" });
      refresh();
    } finally {
      setRowBusy(key, false);
    }
  };

  const handleAddOffbook = async () => {
    const res = await fetch("/api/saps/offbook", {
      method: "POST",
      body: JSON.stringify({ email: offbookEmail, name: offbookName }),
    });
    if (!res.ok) {
      enqueueSnackbar(await readError(res), { variant: "error" });
      return;
    }
    enqueueSnackbar("Off-book person added", { variant: "success" });
    setOffbookEmail("");
    setOffbookName("");
    mutate(PEOPLE_URL);
  };

  // Unlock a delivered (locked) SAP row for reassignment. The old SAP stays
  // valid until a new one is assigned; the assign endpoint then burns it.
  const handleUnlock = (p: ISapPerson) => {
    if (!p.assignment) return;
    const ok = window.confirm(
      `Unlock ${p.name}? Assigning a new SAP will permanently BURN their ` +
        `delivered SAP (ticket ${p.assignment.ticketId ?? p.assignment.sapId}) — ` +
        `burned SAPs can never be reassigned to anyone. ` +
        `(To re-send the same SAP, use Re-download / Email again instead.)`,
    );
    if (ok) setUnlocked((u) => ({ ...u, [rowKey(p)]: true }));
  };

  // render ----------------------------------------------------------------
  return (
    <>
      <Hero
        imageStyles={{
          backgroundImage: "url(/banners/storage.jpg)",
          backgroundSize: "cover",
        }}
        text="SAPs"
      />
      <Container component="main" sx={{ mb: 6 }}>
        <Typography sx={{ mb: 2 }}>
          Setup Access Pass management
          {burnYear ? ` — ${burnYear}` : ""}. Upload the year&apos;s batch PDF,
          then assign and deliver passes. A downloaded or emailed SAP is locked.
        </Typography>

        {/* upload */}
        <Box
          component="section"
          sx={{ mb: 4, display: "flex", alignItems: "center", gap: 2 }}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleUpload(file);
            }}
          />
          <Button
            variant="contained"
            startIcon={<UploadFileIcon />}
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
          >
            {uploading ? "Uploading…" : "Upload SAP batch PDF"}
          </Button>
          {(poolData?.saps.length ?? 0) > 0 && (
            <Typography component="span" sx={{ color: "error.main" }}>
              The {burnYear} SAPs have been uploaded
            </Typography>
          )}
        </Box>

        {/* people */}
        <Typography variant="h5" sx={{ mb: 1 }}>
          People
        </Typography>
        {/* #514: what the columns and colours mean */}
        <Typography color="text.secondary" sx={{ mb: 1 }} variant="body2">
          Green rows have met every SAP requirement, red rows are still missing
          some, grey rows are not earning a SAP from us. Under SAP date,
          &quot;Auto&quot; is the day before their first shift,
          &quot;Staff&quot; means the date comes from their credential (tick
          Assign only after picking a date), and &quot;None&quot; means no early
          entry is needed. Picking a date always wins. CSP = Census Shift
          Points.
        </Typography>
        {late.length > 0 && (
          <Alert
            action={
              <Button color="inherit" onClick={downloadLate}>
                Download CSV
              </Button>
            }
            severity="warning"
            sx={{ mb: 2 }}
          >
            {late.length === 1
              ? "1 pass is dated on or after its holder\u2019s first shift, so it gets them in too late."
              : `${late.length} passes are dated on or after their holder\u2019s first shift, so they get them in too late.`}
          </Alert>
        )}
        <TableContainer component={Paper} sx={{ mb: 4 }}>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Name</TableCell>
                <TableCell>First shift</TableCell>
                <TableCell>To-do</TableCell>
                <TableCell>SAP date</TableCell>
                <TableCell align="center">Assign</TableCell>
                <TableCell>Deliver</TableCell>
                <TableCell>Notes</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {people.map((p) => {
                const key = rowKey(p);
                const assignment = p.assignment;
                const isReceived = assignment?.status === "received";
                const isAssigned = assignment?.status === "assigned";
                const choice = dateChoice[key] ?? p.dateOverride ?? "auto";
                const rowBusy = busy[key] ?? false;
                const isUnlocked = isReceived && (unlocked[key] ?? false);
                // Row tint: grey = not currently getting one of our SAPs
                // (external SAP or no eligible shift), light red = missing
                // items, light green = all requirements complete.
                const rowBg =
                  p.standing === "external" || p.standing === "not_earning"
                    ? "#e0e0e0"
                    : p.standing === "missing"
                      ? "#ffebee"
                      : p.standing === "complete"
                        ? "#e8f5e9"
                        : undefined;
                return (
                  <TableRow key={key} hover sx={{ bgcolor: rowBg }}>
                    <TableCell>
                      <Stack
                        direction="row"
                        spacing={1}
                        alignItems="center"
                      >
                        {p.shiftboardId != null ? (
                          <MuiLink
                            component={Link}
                            href={`/volunteers/${p.shiftboardId}/info`}
                          >
                            {p.name}
                          </MuiLink>
                        ) : (
                          <span>{p.name}</span>
                        )}
                        {p.worldName && p.worldName !== p.name && (
                          <Typography
                            component="span"
                            variant="body2"
                            color="text.secondary"
                          >
                            &quot;{p.worldName}&quot;
                          </Typography>
                        )}
                        {p.kind === "offbook" && (
                          <Chip label="off-book" size="small" />
                        )}
                        {p.isStaff && (
                          <Tooltip title="Has the Staff role (set on their volunteer page or the Roles page)">
                            <Chip label="Staff" size="small" color="info" />
                          </Tooltip>
                        )}
                      </Stack>
                    </TableCell>
                    <TableCell>
                      {p.firstShiftDayname ?? p.firstShiftDate ?? "—"}
                    </TableCell>
                    <TableCell>
                      {p.standing === "external" ? (
                        <Tooltip title="Getting a SAP from another group">
                          <span>External SAP</span>
                        </Tooltip>
                      ) : p.kind === "offbook" ? (
                        <span>Off-book, nothing tracked</span>
                      ) : p.standing === "not_earning" ? (
                        <Tooltip
                          title={
                            p.isStaff
                              ? "Staff: their arrival date comes from their credential"
                              : "No credit-earning shift on or before gates-open Sunday, so no early entry is needed"
                          }
                        >
                          <span>Not earning a SAP</span>
                        </Tooltip>
                      ) : p.missingSummary.length > 0 ? (
                        <Tooltip
                          title={`Missing: ${p.missingDetail.join("; ")}`}
                        >
                          <span>Missing {p.missingSummary.join(", ")}</span>
                        </Tooltip>
                      ) : (
                        <Stack
                          direction="row"
                          spacing={0.5}
                          alignItems="center"
                        >
                          <CheckCircleIcon color="success" fontSize="small" />
                          <span>Complete</span>
                        </Stack>
                      )}
                    </TableCell>
                    <TableCell>
                      {isLate(p) && (
                        <Chip
                          color="warning"
                          label="Not before first shift"
                          size="small"
                          sx={{ mb: 0.5 }}
                        />
                      )}
                      {assignment && !isUnlocked ? (
                        <Box>{assignment.sapDate}</Box>
                      ) : (
                        <Select
                          size="small"
                          value={choice}
                          disabled={rowBusy}
                          onChange={(e) => handleDateChoice(p, e.target.value)}
                          sx={{ minWidth: 160 }}
                        >
                          <MenuItem value="auto">
                            {p.autoLabel}
                            {p.autoLabel !== "Staff" && p.autoSapDayname
                              ? ` (${p.autoSapDayname})`
                              : ""}
                          </MenuItem>
                          {availableDates.map((d) => (
                            <MenuItem key={d.date} value={d.date}>
                              {(d.dayname ?? d.date) + ` (${d.count})`}
                            </MenuItem>
                          ))}
                          {choice !== "auto" &&
                            !availableDates.some((d) => d.date === choice) && (
                              <MenuItem value={choice} disabled>
                                {choice} (none left)
                              </MenuItem>
                            )}
                        </Select>
                      )}
                    </TableCell>
                    <TableCell align="center">
                      {isReceived && !isUnlocked ? (
                        <Tooltip title="Issued — locked. Click to unlock and reassign.">
                          <IconButton size="small" onClick={() => handleUnlock(p)}>
                            <LockIcon color="disabled" fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      ) : (
                        <input
                          type="checkbox"
                          checked={Boolean(assignment) && !isUnlocked}
                          disabled={rowBusy}
                          onChange={(e) =>
                            handleAssignToggle(p, e.target.checked)
                          }
                        />
                      )}
                    </TableCell>
                    <TableCell>
                      {isAssigned && (
                        <Stack direction="row" spacing={1}>
                          <Button
                            size="small"
                            startIcon={<DownloadIcon />}
                            disabled={rowBusy}
                            onClick={() => handleDownload(p)}
                          >
                            Download
                          </Button>
                          <Button
                            size="small"
                            startIcon={<EmailIcon />}
                            disabled={rowBusy}
                            onClick={() => handleEmail(p)}
                          >
                            Email
                          </Button>
                        </Stack>
                      )}
                      {isReceived && assignment && (
                        <Stack direction="row" spacing={1} alignItems="center">
                          <Button
                            size="small"
                            startIcon={<DownloadIcon />}
                            href={`/api/saps/${assignment.sapId}/file`}
                          >
                            Re-download
                          </Button>
                          <Button
                            size="small"
                            startIcon={<EmailIcon />}
                            disabled={rowBusy}
                            onClick={() => handleEmail(p)}
                          >
                            Email again
                          </Button>
                          <Chip
                            size="small"
                            label={`via ${assignment.receivedVia}`}
                          />
                        </Stack>
                      )}
                    </TableCell>
                    <TableCell>
                      <TextField
                        size="small"
                        multiline
                        maxRows={4}
                        placeholder="Note / exception…"
                        value={notesDraft[key] ?? p.notes ?? ""}
                        onChange={(e) => handleNotesChange(p, e.target.value)}
                        onFocus={() => {
                          notesFocusKey.current = key;
                        }}
                        onBlur={() => {
                          notesFocusKey.current = null;
                          if (!notesTimers.current[key]) settleNotes(key);
                        }}
                        sx={{ minWidth: 200 }}
                      />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>

        {/* off-book */}
        <Typography variant="h5" sx={{ mb: 1 }}>
          Add off-book person
        </Typography>
        <Stack direction="row" spacing={2} sx={{ mb: 4 }} alignItems="center">
          <TextField
            label="Email"
            size="small"
            value={offbookEmail}
            onChange={(e) => setOffbookEmail(e.target.value)}
          />
          <TextField
            label="Name (optional)"
            size="small"
            value={offbookName}
            onChange={(e) => setOffbookName(e.target.value)}
          />
          <Button
            variant="outlined"
            disabled={!offbookEmail}
            onClick={handleAddOffbook}
          >
            Add
          </Button>
        </Stack>

        {/* pool / disposition */}
        <Typography variant="h5" sx={{ mb: 1 }}>
          All SAPs
        </Typography>
        <TableContainer component={Paper}>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Date</TableCell>
                <TableCell>Ticket ID</TableCell>
                <TableCell>Disposition</TableCell>
                <TableCell>Assignee</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {(poolData?.saps ?? []).map((s) => (
                <TableRow key={s.sapId} hover>
                  <TableCell>{s.sapDate}</TableCell>
                  <TableCell>{s.ticketId}</TableCell>
                  <TableCell>
                    <Chip
                      size="small"
                      label={
                        s.disposition +
                        (s.receivedVia ? ` (${s.receivedVia})` : "")
                      }
                      color={
                        s.disposition === "received"
                          ? "success"
                          : s.disposition === "burned"
                            ? "error"
                            : s.disposition === "assigned"
                              ? "warning"
                              : "default"
                      }
                    />
                  </TableCell>
                  <TableCell>{s.assignee ?? "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Container>
    </>
  );
};
