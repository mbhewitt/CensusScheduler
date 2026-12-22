"use client";

import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Container,
  Stack,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tabs,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import dayjs from "dayjs";
import { useSnackbar } from "notistack";
import { useContext, useState } from "react";
import useSWR from "swr";

import { EditableContent } from "@/components/content/EditableContent";
import { SnackbarText } from "@/components/general/SnackbarText";
import { Hero } from "@/components/layout/Hero";
import type { IRoundShift, Pref } from "@/lib/leadRound";
import { DeveloperModeContext } from "@/state/developer-mode/context";
import { SessionContext } from "@/state/session/context";
import { checkIsAdmin, checkIsFormEditor } from "@/utils/checkIsRoleExist";
import { fetcherGet, fetcherTrigger } from "@/utils/fetcher";
import { formatTime, spellDateName } from "@/utils/formatDateTime";

// #760 (Mew 2026-11-30): invitees mark every lead/driver shift Preferred /
// Only if needed / Can't do; the scheduler sees answers, history and
// overlaps (nothing blocks), drafts assignments, then publishes them.

const PREF_LABEL: Record<Pref, string> = {
  cant: "Can't do",
  if_needed: "Only if needed",
  preferred: "Preferred",
};
const PREF_COLOR = {
  cant: "default",
  if_needed: "info",
  preferred: "success",
} as const;
const PREF_RANK = { cant: 3, if_needed: 1, preferred: 0 };

type IMine = IRoundShift & { pref: null | Pref };
interface ISchedule {
  admin: boolean;
  asks: { pref: null | Pref; shiftboardId: number; timePositionId: number }[];
  drafts: { shiftboardId: number; timePositionId: number }[];
  history: { n: number; position: string; shiftboardId: number }[];
  people: {
    playaName: null | string;
    shiftboardId: number;
    worldName: null | string;
  }[];
  shifts: IRoundShift[];
  signups: {
    endTime: string;
    playaName: null | string;
    shiftboardId: number;
    startTime: string;
    timePositionId: number;
    worldName: null | string;
  }[];
}

// "Saturday, September 5 · Man Burn Saturday". Shift times are Pacific.
const dayOf = (s: IRoundShift) => {
  const date = s.date ?? s.startTime?.slice(0, 10);
  if (!date) return "Date to be set";
  const day = dayjs(date).format("dddd, MMMM D");
  const name = s.datename && spellDateName(s.datename);
  return name && !day.startsWith(name) ? `${day} · ${name}` : day;
};
const timeOf = (s: IRoundShift) => formatTime(s.startTime, s.endTime);
const nameOf = (p?: { playaName: null | string; worldName: null | string }) =>
  p?.playaName || p?.worldName || "(no name)";
// strict overlap, like the add rules (#424)
const overlaps = (
  a: { endTime: string; startTime: string },
  b: { endTime: string; startTime: string }
) =>
  new Date(a.startTime).getTime() < new Date(b.endTime).getTime() &&
  new Date(b.startTime).getTime() < new Date(a.endTime).getTime();

const byDay = <T extends IRoundShift>(list: T[]) =>
  list.reduce<[string, T[]][]>((days, s) => {
    const day = dayOf(s);
    const last = days[days.length - 1];
    if (last?.[0] === day) last[1].push(s);
    else days.push([day, [s]]);
    return days;
  }, []);

const useNotify = () => {
  const { enqueueSnackbar } = useSnackbar();
  return (error: unknown) =>
    enqueueSnackbar(
      <SnackbarText>
        <strong>{(error as Error).message}</strong>
      </SnackbarText>,
      { variant: "error" }
    );
};

const MyAnswers = () => {
  const { data, mutate } = useSWR<{ shifts: IMine[] }>(
    "/api/lead-round",
    fetcherGet
  );
  const notify = useNotify();
  const [saveState, setSaveState] = useState("");
  if (!data) return null;
  if (!data.shifts.length)
    return (
      <Typography color="text.secondary">
        Nothing to answer right now. If you&apos;ve been asked to lead or drive,
        your shifts show up here once they&apos;re set up.
      </Typography>
    );
  const answered = data.shifts.filter((s) => s.pref).length;

  const answer = async (s: IMine, pref: null | Pref) => {
    const shifts = data.shifts.map((x) =>
      x.timePositionId === s.timePositionId ? { ...x, pref } : x
    );
    setSaveState("Saving...");
    try {
      await mutate(
        fetcherTrigger("/api/lead-round", {
          arg: {
            body: { pref, timePositionId: s.timePositionId },
            method: "PUT",
          },
        }).then(() => ({ shifts })),
        { optimisticData: { shifts }, rollbackOnError: true }
      );
      setSaveState("Saved.");
    } catch (error) {
      setSaveState("Not saved. Try again.");
      notify(error);
    }
  };

  return (
    <>
      <Typography sx={{ mb: 2 }}>
        Mark every shift: <strong>Preferred</strong>,{" "}
        <strong>Only if needed</strong>, or <strong>Can&apos;t do</strong>.
        Answers save as you go and you can change them until we schedule. Times
        are Pacific. ({answered} of {data.shifts.length} answered)
      </Typography>
      {/* empty until a scheduler types the answer-by date for this round */}
      <Typography component="div" sx={{ fontWeight: 700 }}>
        <EditableContent fallbackHtml="" slug="leadshifts.deadline" />
      </Typography>
      <Typography role="status" sx={{ mb: 2, minHeight: "1.5em" }}>
        {saveState}
      </Typography>
      {byDay(data.shifts).map(([day, list]) => (
        <Box key={day} sx={{ mb: 3 }}>
          <Typography component="h2" sx={{ mb: 1 }} variant="h6">
            {day}
          </Typography>
          {list.map((s) => (
            <Stack
              alignItems={{ sm: "center" }}
              direction={{ sm: "row", xs: "column" }}
              gap={1}
              key={s.timePositionId}
              sx={{ borderBottom: 1, borderColor: "divider", py: 1 }}
            >
              <Box sx={{ flex: 1 }}>
                <Typography>
                  {s.position} · {s.shiftName}
                </Typography>
                <Typography color="text.secondary" variant="body2">
                  {timeOf(s)}
                </Typography>
              </Box>
              <ToggleButtonGroup
                aria-label={`${s.position} ${day} ${timeOf(s)}`}
                exclusive
                onChange={(_, v) => answer(s, v)}
                sx={{ width: { sm: "auto", xs: "100%" } }}
                value={s.pref}
              >
                {(Object.keys(PREF_LABEL) as Pref[])
                  .sort((a, b) => PREF_RANK[a] - PREF_RANK[b])
                  .map((p) => (
                    <ToggleButton
                      key={p}
                      sx={{
                        "&.Mui-selected, &.Mui-selected:hover": {
                          bgcolor: "primary.main",
                          color: "primary.contrastText",
                        },
                        bgcolor: "background.paper",
                        borderColor: "text.secondary",
                        color: "text.primary",
                        flex: 1,
                      }}
                      value={p}
                    >
                      {PREF_LABEL[p]}
                    </ToggleButton>
                  ))}
              </ToggleButtonGroup>
            </Stack>
          ))}
        </Box>
      ))}
    </>
  );
};

export const Schedule = () => {
  const { data, mutate } = useSWR<ISchedule>(
    "/api/lead-round/schedule",
    fetcherGet
  );
  const notify = useNotify();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<null | {
    added: number;
    people: number;
    skipped: string[];
    warnings: string[];
  }>(null);
  if (!data) return null;

  const people = new Map(data.people.map((p) => [p.shiftboardId, p]));
  const shiftById = new Map(data.shifts.map((s) => [s.timePositionId, s]));
  const done = new Map(
    data.history.map((h) => [`${h.shiftboardId}|${h.position}`, Number(h.n)])
  );
  // each person's live signups + drafts, with times, for overlaps and load
  const busyTimes = (id: number) => [
    ...data.signups.filter((x) => x.shiftboardId === id),
    ...data.drafts
      .filter((x) => x.shiftboardId === id)
      .map((x) => ({ ...x, ...shiftById.get(x.timePositionId)! })),
  ];
  const roundLoad = (id: number) =>
    busyTimes(id).filter((x) => shiftById.has(x.timePositionId)).length;

  const draft = async (
    shiftboardId: number,
    timePositionId: number,
    method: "DELETE" | "POST"
  ) => {
    setBusy(true);
    try {
      await fetcherTrigger("/api/lead-round/schedule", {
        arg: { body: { shiftboardId, timePositionId }, method },
      });
      await mutate();
    } catch (error) {
      notify(error);
    } finally {
      setBusy(false);
    }
  };
  const publish = async () => {
    if (
      !window.confirm(
        `Add all ${data.drafts.length} drafted assignments and email each person once?`
      )
    )
      return;
    setBusy(true);
    try {
      setResult(
        await fetcherTrigger("/api/lead-round/publish", {
          arg: { method: "POST" },
        })
      );
      await mutate();
    } catch (error) {
      notify(error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Stack alignItems="center" direction="row" gap={2} sx={{ mb: 2 }}>
        <Typography sx={{ flex: 1 }}>
          Assignments are drafts until you publish. Publishing adds everyone to
          their shifts and sends each person one email.
        </Typography>
        {data.admin && (
          <Button
            disabled={busy || !data.drafts.length}
            onClick={publish}
            variant="contained"
          >
            Publish {data.drafts.length} drafted
          </Button>
        )}
      </Stack>
      {result && (
        <Alert
          severity={result.skipped.length ? "warning" : "success"}
          sx={{ mb: 2 }}
        >
          Added {result.added} shifts for {result.people} people.
          {[...result.skipped, ...result.warnings].map((w) => (
            <Box key={w}>{w}</Box>
          ))}
        </Alert>
      )}
      {!data.shifts.length && (
        <Typography color="text.secondary">
          No upcoming lead or critical shifts yet.
        </Typography>
      )}
      {byDay(data.shifts).map(([day, list]) => (
        <Box key={day} sx={{ mb: 3 }}>
          <Typography component="h2" sx={{ mb: 1 }} variant="h6">
            {day}
          </Typography>
          {list.map((s) => {
            const inSlot = data.signups.filter(
              (x) => x.timePositionId === s.timePositionId
            );
            const drafted = data.drafts.filter(
              (x) => x.timePositionId === s.timePositionId
            );
            const taken = new Set(
              [...inSlot, ...drafted].map((x) => x.shiftboardId)
            );
            const candidates = data.asks
              .filter(
                (a) =>
                  a.timePositionId === s.timePositionId &&
                  !taken.has(a.shiftboardId)
              )
              .map((a) => ({
                ...a,
                done: done.get(`${a.shiftboardId}|${s.position}`) ?? 0,
                overlap: busyTimes(a.shiftboardId).some(
                  (b) => b.timePositionId !== s.timePositionId && overlaps(b, s)
                ),
              }))
              .sort(
                (a, b) =>
                  (a.pref ? PREF_RANK[a.pref] : 2) -
                    (b.pref ? PREF_RANK[b.pref] : 2) || b.done - a.done
              );
            const filled = inSlot.length + drafted.length;
            return (
              <Card key={s.timePositionId} sx={{ mb: 2 }} variant="outlined">
                <CardContent>
                  <Typography component="h3" variant="subtitle1">
                    <strong>{s.position}</strong> · {s.shiftName} ·{" "}
                    {timeOf(s)}
                  </Typography>
                  <Typography
                    color={filled < s.slots ? "warning.main" : "text.secondary"}
                    variant="body2"
                  >
                    {filled} of {s.slots} filled
                    {drafted.length ? ` (${drafted.length} drafted)` : ""}
                  </Typography>
                  <Stack direction="row" flexWrap="wrap" gap={1} sx={{ my: 1 }}>
                    {inSlot.map((x) => (
                      <Chip key={x.shiftboardId} label={nameOf(x)} />
                    ))}
                    {drafted.map((x) => (
                      <Chip
                        color="primary"
                        key={x.shiftboardId}
                        label={`${nameOf(people.get(x.shiftboardId))} (draft)`}
                        onDelete={
                          data.admin && !busy
                            ? () =>
                                draft(
                                  x.shiftboardId,
                                  s.timePositionId,
                                  "DELETE"
                                )
                            : undefined
                        }
                        variant="outlined"
                      />
                    ))}
                  </Stack>
                  {candidates.length > 0 && (
                    <Table size="small">
                      <TableHead>
                        <TableRow>
                          <TableCell>Who</TableCell>
                          <TableCell>Answer</TableCell>
                          <TableCell>Done before</TableCell>
                          <TableCell>This round</TableCell>
                          <TableCell />
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {candidates.map((c) => (
                          <TableRow key={c.shiftboardId}>
                            <TableCell>
                              {nameOf(people.get(c.shiftboardId))}
                            </TableCell>
                            <TableCell>
                              {c.pref ? (
                                <Chip
                                  color={PREF_COLOR[c.pref]}
                                  label={PREF_LABEL[c.pref]}
                                  size="small"
                                />
                              ) : (
                                "No answer"
                              )}
                            </TableCell>
                            <TableCell>{c.done}×</TableCell>
                            <TableCell>
                              {roundLoad(c.shiftboardId)}
                              {c.overlap && " ⚠️ overlaps another shift"}
                            </TableCell>
                            <TableCell align="right">
                              {data.admin && (
                                <Button
                                  disabled={busy}
                                  onClick={() =>
                                    draft(
                                      c.shiftboardId,
                                      s.timePositionId,
                                      "POST"
                                    )
                                  }
                                  size="small"
                                >
                                  Assign
                                </Button>
                              )}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </Box>
      ))}
    </>
  );
};

export const LeadShifts = () => {
  const {
    developerModeState: { accountType },
  } = useContext(DeveloperModeContext);
  const {
    sessionState: {
      user: { roleList },
    },
  } = useContext(SessionContext);
  const scheduler =
    checkIsAdmin(accountType, roleList) ||
    checkIsFormEditor(accountType, roleList);
  const [view, setView] = useState<"mine" | "schedule">("mine");

  return (
    <>
      <Hero
        imageStyles={{
          backgroundImage: "url(/banners/desk-person.jpg)",
          backgroundSize: "cover",
        }}
        text="Lead shifts"
      />
      <Container component="main" sx={{ mb: 6 }}>
        {scheduler && (
          <Tabs onChange={(_, v) => setView(v)} sx={{ mb: 2 }} value={view}>
            <Tab label="My answers" value="mine" />
            <Tab label="Schedule" value="schedule" />
          </Tabs>
        )}
        {view === "mine" ? <MyAnswers /> : <Schedule />}
      </Container>
    </>
  );
};
