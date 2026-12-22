"use client";

import { Close as CloseIcon } from "@mui/icons-material";
import {
  Alert,
  Box,
  Button,
  Container,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  MenuItem,
  Stack,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  Typography,
} from "@mui/material";
import { useEffect, useRef, useState } from "react";
import useSWR from "swr";

import { useGuardedClose } from "@/components/general/useGuardedClose";
import { ErrorPage } from "@/components/general/ErrorPage";
import { Loading } from "@/components/general/Loading";
import { Hero } from "@/components/layout/Hero";
import type { EntryAccess } from "@/lib/dataEntry";
import {
  BLANK,
  type EntryAnswers,
  type EntryField,
  type EntryFormRow,
  isWriteIn,
  keyStep,
  optionKey,
  outlier,
} from "@/lib/dataEntry.logic";
import { fetcherGet } from "@/utils/fetcher";

// #734 lab data entry: key the paper sampling forms without the mouse.
// Spec: experiments/2026-09-16_E001_DataEntryAnalysis/APP_SPEC.md.

type View = "all" | "key" | "lead" | "mine";
interface IData {
  access: EntryAccess;
  fields: EntryField[] | null;
  forms: (EntryFormRow & { year: number })[];
  keyers: Record<string, string>;
  keyReady: boolean;
  sites: string[];
  summary: null | { rekey: { compared: number; differing: number } };
  year: number;
}
interface IEnvelope {
  envelopeId: number;
  lane: string;
  rekeyOf: null | number;
  shiftDate: string;
  shiftLabel: string;
  site: string;
}

const send = async (url: string, method: string, body?: unknown) => {
  const res = await fetch(url, {
    body: body === undefined ? undefined : JSON.stringify(body),
    credentials: "same-origin",
    method,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.message ?? `Failed (${res.status})`);
  return data;
};

// a short buzz for a key that doesn't fit (the spec's "out-of-range keys buzz")
let audio: AudioContext | null = null;
const buzz = () => {
  try {
    audio = audio ?? new AudioContext();
    const o = audio.createOscillator();
    const g = audio.createGain();
    o.type = "square";
    o.frequency.value = 220;
    g.gain.value = 0.08;
    o.connect(g);
    g.connect(audio.destination);
    o.start();
    o.stop(audio.currentTime + 0.12);
  } catch {
    // no sound available; the red field still shows it
  }
};

const shown = (f: EntryField, a: EntryAnswers) => {
  const v = a[f.id];
  if (v === undefined) return "";
  if (v === BLANK) return "(blank)";
  const text = a[`${f.id}_text`] ? ` “${a[`${f.id}_text`]}”` : "";
  if (f.type === "choice") return `${v} ${f.options?.[Number(v) - 1]}${text}`;
  if (f.type === "multi")
    return (
      v
        .split(",")
        .map((i) => f.options?.[Number(i) - 1])
        .join(", ") + text
    );
  return v;
};

// The keying screen: one field at a time, top to bottom like the paper.
// Digits pick and advance; "." = blank; "-" = rest of the form blank;
// Backspace steps back; Enter on the last line saves.
export const KeyingForm = ({
  fields,
  initial,
  onEdit,
  onSubmit,
  submitLabel,
}: {
  fields: EntryField[];
  initial?: EntryAnswers;
  onEdit?: () => void;
  onSubmit: (answers: EntryAnswers, ms: number) => Promise<boolean>;
  submitLabel: string;
}) => {
  const [answers, setAnswers] = useState<EntryAnswers>(initial ?? {});
  const [cur, setCur] = useState(0);
  const [buf, setBuf] = useState("");
  const [confirm, setConfirm] = useState<null | string>(null);
  const [writeIn, setWriteIn] = useState(false);
  const [text, setText] = useState("");
  const [bad, setBad] = useState(false);
  const [busy, setBusy] = useState(false);
  const started = useRef(0);
  const box = useRef<HTMLDivElement>(null);
  const field = fields[cur];
  const typing = writeIn || field?.type === "text";

  useEffect(() => {
    started.current = Date.now(); // time-per-form starts when the form shows
  }, []);
  useEffect(() => {
    if (!typing) box.current?.focus();
  }, [cur, typing]);
  const edited =
    buf !== "" ||
    Object.keys({ ...initial, ...answers }).some(
      (k) => answers[k] !== initial?.[k]
    );
  useEffect(() => {
    if (edited) onEdit?.();
  }, [edited, onEdit]);

  const reject = () => {
    buzz();
    setBad(true);
    setTimeout(() => setBad(false), 250);
  };
  const advance = () => {
    setBuf("");
    setConfirm(null);
    setCur((c) => c + 1);
  };
  const commit = (value: string) => {
    const next = { ...answers, [field.id]: value };
    delete next[`${field.id}_text`];
    setAnswers(next);
    const chosen =
      value === BLANK
        ? []
        : field.type === "choice"
          ? [Number(value)]
          : field.type === "multi"
            ? value.split(",").map(Number)
            : [];
    if (chosen.some((i) => isWriteIn(field.options?.[i - 1]))) {
      setBuf("");
      setText(initial?.[`${field.id}_text`] ?? "");
      setWriteIn(true);
    } else advance();
  };
  const save = async () => {
    setBusy(true);
    const ok = await onSubmit(answers, Date.now() - started.current);
    setBusy(false);
    if (ok) {
      setAnswers({});
      setCur(0);
      started.current = Date.now();
      box.current?.focus();
    }
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (typing || busy || e.ctrlKey || e.metaKey || e.altKey) return;
    const { key } = e;
    if (key.length > 1 && key !== "Enter" && key !== "Backspace") return;
    e.preventDefault();
    if (cur >= fields.length) {
      if (key === "Enter") save();
      else if (key === "Backspace") setCur(fields.length - 1);
      else reject();
      return;
    }
    if (key === "-" && !buf) {
      const rest = Object.fromEntries(
        fields.slice(cur).map((f) => [f.id, answers[f.id] ?? BLANK])
      );
      setAnswers({ ...answers, ...rest });
      setCur(fields.length);
      return;
    }
    if (confirm !== null) {
      if (key === "Enter") commit(confirm);
      else if (key === "Backspace") {
        setBuf(confirm.slice(0, -1));
        setConfirm(null);
      } else reject();
      return;
    }
    const r = keyStep(field, buf, key);
    if (r.kind === "back") {
      if (cur > 0) setCur(cur - 1);
    } else if (r.kind === "buffer") setBuf(r.buf);
    else if (r.kind === "reject") reject();
    else if (outlier(field, r.value)) {
      setBuf(r.value);
      setConfirm(r.value);
    } else commit(r.value);
  };

  return (
    <Box
      onKeyDown={onKey}
      ref={box}
      sx={{ outline: "none" }}
      tabIndex={0}
      aria-label="Keying form"
    >
      <Table size="small">
        <TableBody>
          {fields.map((f, i) => (
            <TableRow
              key={f.id}
              onClick={() => {
                setCur(i);
                setBuf("");
                setConfirm(null);
                setWriteIn(false);
              }}
              selected={i === cur}
              sx={{
                cursor: "pointer",
                ...(i === cur && bad ? { bgcolor: "error.light" } : {}),
              }}
            >
              <TableCell sx={{ width: "40%" }}>{f.label}</TableCell>
              <TableCell>
                {i === cur && field.type === "text" ? (
                  <TextField
                    autoFocus
                    onChange={(e) => setText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        commit(text.trim() || BLANK);
                        setText("");
                      }
                    }}
                    size="small"
                    value={text}
                  />
                ) : i === cur && writeIn ? (
                  <Stack direction="row" spacing={1} alignItems="center">
                    <span>{shown(f, answers)}</span>
                    <TextField
                      autoFocus
                      label="Write-in (Enter)"
                      onChange={(e) => setText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          const t = text.trim();
                          const next = { ...answers };
                          if (t) next[`${f.id}_text`] = t;
                          setAnswers(next);
                          setWriteIn(false);
                          setText("");
                          advance();
                        }
                      }}
                      size="small"
                      value={text}
                    />
                  </Stack>
                ) : i === cur ? (
                  <Box>
                    <strong>{buf || shown(f, answers) || "…"}</strong>
                    {confirm !== null && (
                      <Typography color="warning.main" variant="body2">
                        Unusual value. Enter keeps it, Backspace fixes it.
                      </Typography>
                    )}
                    {f.options && (
                      <Typography color="text.secondary" variant="body2">
                        {f.options
                          .map((o, k) => `${optionKey(k)} ${o}`)
                          .join(" · ")}
                        {f.type === "multi" ? " (Enter when done)" : ""}
                      </Typography>
                    )}
                  </Box>
                ) : (
                  shown(f, answers)
                )}
              </TableCell>
            </TableRow>
          ))}
          <TableRow selected={cur >= fields.length}>
            <TableCell colSpan={2}>
              <Button disabled={busy} onClick={save} variant="contained">
                {submitLabel}
              </Button>{" "}
              {cur >= fields.length && "Press Enter"}
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
      <Typography color="text.secondary" sx={{ mt: 1 }} variant="body2">
        Keys: the option number (a, b… after 9) · . blank · - rest blank ·
        Backspace back · Enter next/save
      </Typography>
    </Box>
  );
};

const Keying = ({ data, onSaved }: { data: IData; onSaved: () => void }) => {
  const [envelope, setEnvelope] = useState<IEnvelope | null>(null);
  const [head, setHead] = useState({
    lane: "",
    shiftDate: new Date().toISOString().slice(0, 10),
    shiftLabel: "",
    site: data.sites[0],
  });
  const [seq, setSeq] = useState(1);
  const [times, setTimes] = useState<number[]>([]);
  const [message, setMessage] = useState("");
  const fields = data.fields ?? [];

  const start = async (rekey: boolean) => {
    setMessage("");
    try {
      const e = await send(
        "/api/data-entry",
        "POST",
        rekey ? { rekey: true, year: data.year } : { ...head, year: data.year }
      );
      setEnvelope(e);
      setSeq(1);
    } catch (err) {
      setMessage((err as Error).message);
    }
  };

  if (!envelope) {
    return (
      <Stack spacing={2} sx={{ maxWidth: 480 }}>
        <Typography variant="h6">Start an envelope</Typography>
        <TextField
          label="Site"
          onChange={(e) => setHead({ ...head, site: e.target.value })}
          select
          size="small"
          value={head.site}
        >
          {data.sites.map((s) => (
            <MenuItem key={s} value={s}>
              {s}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          label="Shift date"
          onChange={(e) => setHead({ ...head, shiftDate: e.target.value })}
          size="small"
          type="date"
          value={head.shiftDate}
        />
        <TextField
          label="Shift (e.g. Mon AM)"
          onChange={(e) => setHead({ ...head, shiftLabel: e.target.value })}
          size="small"
          value={head.shiftLabel}
        />
        <TextField
          label="Lane (Gate)"
          onChange={(e) => setHead({ ...head, lane: e.target.value })}
          size="small"
          value={head.lane}
        />
        <Stack direction="row" spacing={1}>
          <Button onClick={() => start(false)} variant="contained">
            Start envelope
          </Button>
          <Button onClick={() => start(true)}>Blind re-key an envelope</Button>
        </Stack>
        {message && <Alert severity="warning">{message}</Alert>}
      </Stack>
    );
  }

  const avg = times.length
    ? Math.round(times.reduce((a, b) => a + b, 0) / times.length / 1000)
    : 0;
  return (
    <Stack spacing={2}>
      <Stack direction="row" spacing={2} alignItems="center" flexWrap="wrap">
        <Typography variant="h6">
          {envelope.rekeyOf ? "Blind re-key: " : ""}
          {envelope.site} · {envelope.shiftDate} {envelope.shiftLabel}
          {envelope.lane && ` · lane ${envelope.lane}`} · form {seq}
        </Typography>
        <Typography color="text.secondary">
          {times.length} keyed{avg ? ` · ${avg}s each` : ""}
        </Typography>
        <Button onClick={() => setEnvelope(null)}>End envelope</Button>
      </Stack>
      {message && <Alert severity="error">{message}</Alert>}
      <KeyingForm
        fields={fields}
        key={`${envelope.envelopeId}-${seq}`}
        onSubmit={async (answers, ms) => {
          try {
            await send("/api/data-entry/forms", "POST", {
              answers,
              envelopeId: envelope.envelopeId,
              keyedMs: ms,
              seq,
            });
            setMessage("");
            setTimes([...times, ms]);
            setSeq(seq + 1);
            onSaved();
            return true;
          } catch (err) {
            setMessage((err as Error).message);
            return false;
          }
        }}
        submitLabel="Save & next"
      />
    </Stack>
  );
};

const FormList = ({ data, onSaved }: { data: IData; onSaved: () => void }) => {
  const [open, setOpen] = useState<
    null | (EntryFormRow & { canEdit?: boolean })
  >(null);
  const [message, setMessage] = useState("");
  const [removeError, setRemoveError] = useState("");
  const guard = useGuardedClose(!!open, () => setOpen(null));
  const fields = data.fields ?? [];
  const forms = [...data.forms].reverse(); // newest first

  return (
    <>
      <Table size="small">
        <TableHead>
          <TableRow>
            <TableCell>Envelope</TableCell>
            <TableCell>Form</TableCell>
            <TableCell>Keyed by</TableCell>
            <TableCell>Keyed at</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {forms.map((f) => (
            <TableRow
              hover
              key={f.formId}
              onClick={async () => {
                setMessage("");
                setRemoveError("");
                setOpen(await send(`/api/data-entry/forms/${f.formId}`, "GET"));
              }}
              sx={{ cursor: "pointer" }}
            >
              <TableCell>
                {f.envelope.rekeyOf ? "re-key · " : ""}
                {f.envelope.site} {f.envelope.shiftDate} {f.envelope.shiftLabel}
                {f.envelope.lane && ` lane ${f.envelope.lane}`}
              </TableCell>
              <TableCell>{f.seq}</TableCell>
              <TableCell>{data.keyers[f.keyedBy] ?? f.keyedBy}</TableCell>
              <TableCell>{f.keyedAt}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {forms.length === 0 && (
        <Typography color="text.secondary" sx={{ mt: 2 }}>
          No forms yet.
        </Typography>
      )}
      <Dialog
        fullWidth
        maxWidth="md"
        onClose={guard.onClose}
        open={!!open}
      >
        {open && (
          <>
            <Stack
              alignItems="flex-start"
              direction="row"
              justifyContent="space-between"
            >
              <DialogTitle>
                {open.envelope.site} {open.envelope.shiftDate} · form {open.seq}
              </DialogTitle>
              <IconButton
                aria-label="Close"
                onClick={guard.onClose}
                sx={{ m: 1 }}
              >
                <CloseIcon />
              </IconButton>
            </Stack>
            <DialogContent onInput={guard.onInput}>
              {message && <Alert severity="error">{message}</Alert>}
              {open.canEdit ? (
                <Stack spacing={1}>
                  <KeyingForm
                    fields={fields}
                    initial={open.answers}
                    onEdit={guard.markDirty}
                    onSubmit={async (answers) => {
                      try {
                        await send(
                          `/api/data-entry/forms/${open.formId}`,
                          "PATCH",
                          { answers }
                        );
                        setOpen(null);
                        onSaved();
                        return true;
                      } catch (err) {
                        setMessage((err as Error).message);
                        return false;
                      }
                    }}
                    submitLabel="Save changes"
                  />
                  <Box>
                    {removeError && (
                      <Alert severity="error">{removeError}</Alert>
                    )}
                    <Button
                      color="error"
                      onClick={async () => {
                        if (!window.confirm("Remove this form?")) return;
                        try {
                          await send(
                            `/api/data-entry/forms/${open.formId}`,
                            "DELETE"
                          );
                        } catch (err) {
                          setRemoveError((err as Error).message);
                          return;
                        }
                        setOpen(null);
                        onSaved();
                      }}
                    >
                      Remove form
                    </Button>
                  </Box>
                </Stack>
              ) : (
                <Table size="small">
                  <TableBody>
                    {fields.map((f) => (
                      <TableRow key={f.id}>
                        <TableCell>{f.label}</TableCell>
                        <TableCell>{shown(f, open.answers)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </DialogContent>
          </>
        )}
      </Dialog>
      {guard.prompt}
    </>
  );
};

export const DataEntry = () => {
  const [tab, setTab] = useState<null | View>(null);
  const view = tab === "key" || tab === null ? "mine" : tab;
  const { data, error, mutate } = useSWR<IData>(
    `/api/data-entry?view=${view}`,
    fetcherGet
  );

  if (error) return <ErrorPage />;
  if (!data) return <Loading />;
  const { access } = data;
  const tabs: [View, string][] = [
    ...(access.key
      ? ([
          ["key", "Key forms"],
          ["mine", "My forms"],
        ] as [View, string][])
      : []),
    ...(access.lead
      ? ([["lead", "My shifts' forms"]] as [View, string][])
      : []),
    ...(access.view ? ([["all", "All forms"]] as [View, string][]) : []),
  ];
  const current = tab ?? tabs[0]?.[0];
  const keyedBy = data.forms.reduce<Record<string, number>>((acc, f) => {
    const name = data.keyers[f.keyedBy] ?? String(f.keyedBy);
    acc[name] = (acc[name] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <>
      <Hero
        imageStyles={{
          backgroundImage: "url(/banners/desk-person.jpg)",
          backgroundSize: "cover",
        }}
        text="Data entry"
      />
      <Container component="main" sx={{ py: 2 }}>
        {!data.keyReady ? (
          <Alert severity="info">
            Data entry isn&apos;t set up on this server yet.
          </Alert>
        ) : tabs.length === 0 ? (
          <Alert severity="info">
            {access.export
              ? "Use the downloads below."
              : "Keying survey forms works only on the lab's data-entry laptops."}
          </Alert>
        ) : (
          <Tabs onChange={(_, v) => setTab(v)} sx={{ mb: 2 }} value={current}>
            {tabs.map(([v, label]) => (
              <Tab key={v} label={label} value={v} />
            ))}
          </Tabs>
        )}
        {data.keyReady && current === "key" && data.fields && (
          <Keying data={data} onSaved={() => mutate()} />
        )}
        {data.keyReady && current && current !== "key" && (
          <>
            {current === "all" && (
              <Stack spacing={1} sx={{ mb: 2 }}>
                <Typography>
                  {data.forms.length} forms ·{" "}
                  {Object.entries(keyedBy)
                    .map(([k, n]) => `${k} ${n}`)
                    .join(" · ")}
                </Typography>
                {data.summary && data.summary.rekey.compared > 0 && (
                  <Typography>
                    Blind re-key: {data.summary.rekey.differing} of{" "}
                    {data.summary.rekey.compared} fields differ (
                    {(
                      (100 * data.summary.rekey.differing) /
                      data.summary.rekey.compared
                    ).toFixed(1)}
                    %)
                  </Typography>
                )}
              </Stack>
            )}
            <FormList data={data} onSaved={() => mutate()} />
          </>
        )}
        {data.keyReady && access.export && (
          <Stack direction="row" spacing={1} sx={{ mt: 3 }}>
            <Button
              href={`/api/data-entry/export?year=${data.year}&format=wide`}
            >
              Download {data.year} (spreadsheet layout)
            </Button>
            <Button
              href={`/api/data-entry/export?year=${data.year}&format=long`}
            >
              Download {data.year} (one row per answer)
            </Button>
          </Stack>
        )}
      </Container>
    </>
  );
};
