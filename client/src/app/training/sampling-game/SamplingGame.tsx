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
  LinearProgress,
  Stack,
  Tab,
  Tabs,
  Typography,
} from "@mui/material";
import NextLink from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

import {
  AirportScene,
  Clicker,
  GateScene,
  type Spot,
} from "@/app/training/sampling-game/art";
import { PaperForm } from "@/app/training/sampling-game/PaperForm";
import { Hero } from "@/components/layout/Hero";
import {
  blankForm,
  type FormField,
  type FormProblem,
  formProblems,
  keyBeats,
  keyMove,
  scenarioFields,
  endTurn,
  type FormFields,
  type GameModule,
  type GameState,
  isComplete,
  type Line,
  meter,
  type Move,
  moveWhy,
  newState,
  nextTurn,
  type Option,
  SCENARIOS,
  SHIFTS,
  type Turn,
} from "@/lib/samplingGame";

// #911 (Mew 2026-11-29, rebuilt 11/30): practice Random Sampling. Gate: a
// vehicle pulls up; wave + click, wave without a click, or stop and sample;
// a sample turns into a conversation with the people in it, then you write
// the top of their forms. Airport: passengers come to your table. Progress
// saves to the account after each turn (see /api/training/game).

type Msg =
  | { by: number; kind: "npc"; text: string }
  | { kind: "you"; ok: boolean; text: string }
  | { kind: "note"; ok: boolean; text: string };
type Phase = "arrive" | "decide" | "talk" | "forms" | "done";

const api = (m: GameModule) => `/api/training/game/${m}`;
const save = (m: GameModule, state: GameState) =>
  fetch(api(m), { body: JSON.stringify({ state }), method: "PUT" })
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null);
const TYPE_MS = 750;
const DRIVE_MS = 1300;

const LEARNED = 3;
const TOP: FormField[] = ["port", "shift", "lane"];
const TOP_NAME: Record<string, string> = {
  lane: "lane",
  port: "port",
  shift: "calendar",
};

// Mew 11/30: name the vehicle number a click would give
const GATE_MOVES: { label: (next: number) => string; move: Move }[] = [
  { label: (n) => `👋 Wave and click vehicle ${n}`, move: "click" },
  { label: () => "👋 Wave, no click", move: "noclick" },
  { label: (n) => `✋ Stop and sample vehicle ${n}`, move: "sample" },
];
const AIRPORT_MOVES: { label: () => string; move: Move }[] = [
  { label: () => "📝 Sample them", move: "sample" },
  { label: () => "🙅 Not in the sample", move: "pass" },
];

export const SamplingGame = () => {
  const [m, setM] = useState<GameModule>("gate");
  const [state, setState] = useState<GameState | null>(null);
  const [completedAt, setCompletedAt] = useState<string | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [turn, setTurn] = useState<Turn | null>(null);
  const [phase, setPhase] = useState<Phase>("arrive");
  const [spot, setSpot] = useState<Spot>("gone");
  const [pose, setPose] = useState<"idle" | "stop" | "wave">("idle");
  const [shown, setShown] = useState(0); // what the clicker reads
  const [chat, setChat] = useState<Msg[]>([]);
  const [typing, setTyping] = useState(false);
  const [beat, setBeat] = useState(0);
  const [options, setOptions] = useState<Option[]>([]);
  const [forms, setForms] = useState<FormFields[]>([]);
  const [want, setWant] = useState<FormFields["mark"][]>([]);
  const [formTab, setFormTab] = useState(0);
  const [problems, setProblems] = useState<FormProblem[]>([]);
  const [hint, setHint] = useState(false);
  // Mew 11/30: slips on the step the situation is about stop it counting;
  // slips anywhere else (others) don't
  const slips = useRef<string[]>([]);
  const others = useRef<string[]>([]);
  const keyDone = useRef(0); // key steps answered
  // Mew 11/30: once they've got the top of the form down (right 3 cars in a
  // row), it's filled in for them. ponytail: this session only
  const learned = useRef<Record<string, number>>({});
  const missed = useRef(new Set<FormField>());
  const [clean, setClean] = useState(false);
  const [redos, setRedos] = useState<string[]>([]);
  const [asides, setAsides] = useState<string[]>([]);
  const [paused, setPaused] = useState(false);
  // tester 11/30: how-to-play first, and the Shift Lead's skip on its own
  const [intro, setIntro] = useState(false);
  const [lead, setLead] = useState<null | { go: () => void; text: string }>(
    null
  );
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const end = useRef<HTMLDivElement>(null);

  const later = (ms: number, f: () => void) => {
    timers.current.push(setTimeout(f, ms));
  };
  const clearTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };
  useEffect(() => clearTimers, []);
  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [chat, typing, phase]);

  // say lines one after another, as if typed, then carry on
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const say = useCallback((lines: Line[], then: () => void) => {
    let t = 0;
    lines.forEach((l) => {
      later(t, () => setTyping(true));
      t += TYPE_MS;
      later(t, () => {
        setTyping(false);
        setChat((c) => [...c, { by: l.by, kind: "npc", text: l.text }]);
      });
    });
    later(t + 50, then);
  }, []);

  const start = useCallback(
    (mod: GameModule, s: GameState) => {
      clearTimers();
      const t = nextTurn(mod, s);
      setTurn(t);
      setLead(null);
      setChat([]);
      setTyping(false);
      setBeat(0);
      setOptions([]);
      setForms([]);
      setProblems([]);
      slips.current = [];
      others.current = [];
      keyDone.current = 0;
      setPose("idle");
      setShown(s.clicker);
      setSpot("gone");
      setPhase("arrive");
      // jump to the start out of sight (no transition), then drive in
      const driveIn = (arrival: Line[]) => {
        later(30, () => setSpot("away"));
        later(120, () => setSpot("stopped"));
        later(DRIVE_MS, () => {
          if (mod === "airport" && !t.cast.length) {
            // the Shift Lead with a Skip card: no one to talk to
            say(arrival, () => openForms(t, t.want));
            return;
          }
          say(arrival, () => setPhase("decide"));
        });
      };
      if (mod === "gate" && t.scenario === "g.skip") {
        // the Shift Lead walks up before the car does; it stays in the chat
        setChat(
          t.arrival.map((l) => ({ by: l.by, kind: "npc", text: l.text }))
        );
        setLead({
          go: () => {
            setLead(null);
            driveIn([]);
          },
          text: t.arrival[0].text,
        });
        return;
      }
      driveIn(t.arrival);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [say]
  );

  useEffect(() => {
    clearTimers();
    setState(null);
    setTurn(null);
    fetch(api(m))
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => {
        const s: GameState = d.state ?? newState();
        if (!d.state) setIntro(true);
        setCompletedAt(d.completedAt);
        setState(s);
        start(m, s);
      })
      .catch(() => setLoadError(true));
  }, [m, start]);

  // right on what the situation is about, and every key step reached
  const isClean = (t: Turn) =>
    !slips.current.length && keyDone.current === keyBeats(t).length;

  const note = (ok: boolean, text: string) =>
    setChat((c) => [...c, { kind: "note", ok, text }]);

  const finish = (t: Turn, right: boolean) => {
    if (!state) return;
    const s = endTurn(m, state, t, right);
    setState(s);
    setShown(s.clicker);
    setClean(right);
    setRedos(slips.current);
    setAsides(others.current);
    setPhase("done");
    save(m, s).then((saved) => saved && setCompletedAt(saved.completedAt));
  };

  const leave = (t: Turn, right: boolean) => {
    setPose("wave");
    setSpot("past");
    later(DRIVE_MS, () => finish(t, right));
  };

  // the fields that are the same on every form for this turn
  const topRight = (f: FormFields) =>
    !!state &&
    !!turn &&
    f.port === (m === "gate" ? "Gate" : "Airport") &&
    f.shift === state.shift &&
    f.number === turn.number &&
    f.lane === (m === "gate" ? state.lane : null);

  const openForms = (t: Turn, marks: FormFields["mark"][]) => {
    setWant(marks);
    missed.current = new Set();
    const known = (f: FormField) =>
      (learned.current[`${m}.${f}`] ?? 0) >= LEARNED;
    setForms(
      marks.map(() => ({
        ...blankForm(),
        ...(state &&
          known("port") && { port: m === "gate" ? "Gate" : "Airport" }),
        ...(state && known("shift") && { shift: state.shift }),
        ...(state && m === "gate" && known("lane") && { lane: state.lane }),
      }))
    );
    setFormTab(0);
    setProblems([]);
    setPhase("forms");
  };

  const runBeat = (t: Turn, b: number) => {
    setBeat(b);
    if (b >= t.beats.length) {
      setOptions([]);
      say(t.outro, () =>
        t.forms ? openForms(t, t.want) : leave(t, isClean(t))
      );
      return;
    }
    setOptions([]);
    say(t.beats[b].npc, () => setOptions(t.beats[b].options));
  };

  const decide = (move: Move) => {
    if (!turn || !state) return;
    const t = turn;
    const right = move === t.move;
    slips.current = [];
    others.current = [];
    keyDone.current = 0;
    if (!right) (keyMove(t) ? slips : others).current.push("the wrong button");
    setPhase("talk");
    if (!right) note(false, moveWhy(m, state, t));

    if (m === "airport") {
      if (t.move === "sample" || t.beats.length) {
        if (right && t.move === "sample")
          note(
            true,
            `Card #${t.number} in hand: they're your sample. The card number is your Clicker #.`
          );
        return runBeat(t, 0);
      }
      if (right) note(true, moveWhy(m, state, t));
      return say(t.outro, () => {
        setSpot("past");
        later(DRIVE_MS, () => finish(t, right));
      });
    }

    if (t.move === "noclick") {
      if (right) note(true, moveWhy(m, state, t));
      else if (move !== "noclick") note(false, "Your clicker's been set back.");
      return leave(t, right);
    }
    setShown(t.number); // everything else in the lane is clicked
    if (t.move === "click") {
      if (t.forms) {
        // the Shift Lead's skip: clicked, waved through, one Skip form
        if (right)
          note(
            true,
            `Clicked: ${t.number}, and waved through as your Shift Lead asked. One form: circle Skip.`
          );
        setPose("wave");
        setSpot("past");
        return later(DRIVE_MS, () => openForms(t, t.want));
      }
      if (move === "noclick")
        note(
          false,
          `Every vehicle gets clicked: your clicker now reads ${t.number}.`
        );
      if (move === "sample") return leave(t, false);
      if (!t.beats.length) {
        if (right)
          note(
            true,
            `Clicked: ${t.number}. Not a multiple of ${state.interval}, so on it goes.`
          );
        return leave(t, right);
      }
      note(right, "They stop anyway and lean out the window…");
      setPose("wave");
      return runBeat(t, 0);
    }
    // the sample, waved through by mistake: you decided, so it's a Skip (a
    // Vehicle Veto is when they decide not to stop; Mew 11/30)
    if (!right) {
      note(
        false,
        "You waved your sample through, so it counts as a Skip: one form, circle Skip. (It's a Vehicle Veto only when they decide not to stop.)"
      );
      setPose("wave");
      setSpot("past");
      return later(DRIVE_MS, () => openForms(t, ["Skip"]));
    }
    setPose("stop");
    if (t.blowsPast) {
      setSpot("past");
      note(
        false,
        "It didn't stop! It's still clicked, and a vehicle that drives through is a Vehicle Veto: one form."
      );
      return later(DRIVE_MS, () => openForms(t, t.want));
    }
    note(
      true,
      `Clicked: ${t.number}, a multiple of ${state.interval}. Your sample! They stop at the cone.`
    );
    runBeat(t, 0);
  };

  const choose = (o: Option) => {
    if (!turn) return;
    setChat((c) => [...c, { kind: "you", ok: o.ok, text: o.text }]);
    const isKey = keyBeats(turn).includes(turn.beats[beat]);
    if (o.ok) {
      if (isKey) keyDone.current += 1;
      return runBeat(turn, beat + 1);
    }
    (isKey ? slips : others).current.push("a struck-out line");
    setOptions((xs) => xs.filter((x) => x !== o));
    note(false, o.why ?? "Not that one.");
    say(
      [{ by: turn.beats[beat].npc[0]?.by ?? 0, text: o.react ?? "Hm?" }],
      () => undefined
    );
  };

  const handIn = () => {
    if (!turn || !state) return;
    const found = formProblems(m, state, turn, forms, want);
    setProblems(found);
    setHint(false);
    if (found.length) {
      // Mew 11/30: only counts against the situation when the fix is in
      // the part of the form the situation is about
      const about = scenarioFields(turn.scenario);
      (found.some((p) => about.includes(p.field))
        ? slips
        : others
      ).current.push("forms sent back to fix");
      for (const p of found) missed.current.add(p.field);
      return;
    }
    const nowKnown = TOP.filter((f) => {
      if (f === "lane" && m !== "gate") return false;
      const k = `${m}.${f}`;
      const was = learned.current[k] ?? 0;
      learned.current[k] = missed.current.has(f) ? 0 : was + 1;
      return was < LEARNED && learned.current[k] >= LEARNED;
    });
    if (nowKnown.length)
      note(
        true,
        `You've got the ${nowKnown.map((f) => TOP_NAME[f]).join(" and ")} down: filled in for you from now on.`
      );
    const right = isClean(turn) && want.join() === turn.want.join();
    note(true, "Folded and in the sampling bag. Looks right!");
    if (spot === "stopped") leave(turn, right);
    else finish(turn, right);
  };

  const restart = async () => {
    if (!window.confirm("Start over? Your meter goes back to zero.")) return;
    learned.current = {};
    const s = newState();
    setState(s);
    start(m, s);
    await save(m, s);
  };

  if (loadError) {
    return (
      <Container component="main" sx={{ py: 4 }}>
        <Alert severity="error">
          Couldn&apos;t load your progress. Check your connection and reload.
        </Alert>
      </Container>
    );
  }

  const pct = state ? Math.round(meter(m, state) * 100) : 0;
  const who = (by: number) =>
    by < 0
      ? { face: "📋", name: "Shift Lead" }
      : (turn?.cast[by] ?? { face: "🙂", name: "Driver" });

  // Mew 11/30: say which form has a problem; what's wrong waits for Hint
  const badForms = [
    ...new Set(problems.map((p) => p.form).filter((i) => i >= 0)),
  ];
  const whereWrong =
    forms.length === 1
      ? "Something on the form isn't right. Find it, or tap Hint."
      : badForms.length
        ? `${badForms.map((i) => `Form ${i + 1}`).join(" and ")} ${badForms.length > 1 ? "have" : "has"} a problem${problems.some((p) => p.form < 0) ? ", and something's missing across the forms" : ""}. Find it, or tap Hint.`
        : "Something's missing across the forms. Find it, or tap Hint.";
  const chatList = (
    <Stack spacing={1} sx={{ mb: 1 }}>
      {chat.map((c, i) =>
        c.kind === "note" ? (
          <Alert key={i} severity={c.ok ? "success" : "warning"} sx={{ py: 0 }}>
            {c.text}
          </Alert>
        ) : c.kind === "you" ? (
          <Box key={i} sx={{ alignSelf: "flex-end", maxWidth: "85%" }}>
            <Box
              sx={{
                bgcolor: c.ok ? "#ea008b" : "#f5f5f5",
                borderRadius: "14px 14px 2px 14px",
                color: c.ok ? "#fff" : "#999",
                px: 1.5,
                py: 1,
                textDecoration: c.ok ? "none" : "line-through",
              }}
            >
              {c.text}
            </Box>
          </Box>
        ) : (
          <Stack
            alignItems="flex-end"
            direction="row"
            key={i}
            spacing={1}
            sx={{ maxWidth: "85%" }}
          >
            <Box sx={{ fontSize: 28, lineHeight: 1 }}>{who(c.by).face}</Box>
            <Box>
              <Typography color="text.secondary" variant="caption">
                {who(c.by).name}
              </Typography>
              <Box
                sx={{
                  bgcolor: "#f7f2eb",
                  border: "1px solid #e5dccd",
                  borderRadius: "14px 14px 14px 2px",
                  px: 1.5,
                  py: 1,
                }}
              >
                {c.text}
              </Box>
            </Box>
          </Stack>
        )
      )}
      {typing && (
        <Typography
          color="text.secondary"
          sx={{ fontSize: 22, letterSpacing: 3, pl: 5 }}
        >
          …
        </Typography>
      )}
    </Stack>
  );

  return (
    <>
      <Hero
        imageStyles={{
          backgroundImage: "url(/banners/question-seamless.jpg)",
          backgroundSize: "300px 300px",
        }}
        text="Random Sampling practice"
      />
      <Container
        component="main"
        maxWidth="sm"
        sx={{ mb: 6, px: { xs: 1, sm: 2 } }}
      >
        <Tabs
          onChange={(_, v) => setM(v)}
          sx={{ mb: 1 }}
          value={m}
          variant="fullWidth"
        >
          <Tab label="🚗 Gate" value="gate" />
          <Tab label="✈ Airport" value="airport" />
          {/* its own page (#959), listed with the other two modules */}
          <Tab
            component={NextLink}
            href="/training/traffic-tamer"
            label="🚩 Traffic Tamer"
            value="tamer"
          />
        </Tabs>
        {!state || !turn ? (
          <LinearProgress />
        ) : (
          <>
            <Box
              sx={{
                border: 1,
                borderColor: "divider",
                borderRadius: 1,
                overflow: "hidden",
              }}
            >
              {m === "gate" ? (
                <GateScene
                  color={turn.color}
                  kind={turn.kind}
                  lane={state.lane}
                  people={turn.cast.length}
                  pose={pose}
                  spot={spot}
                />
              ) : (
                <AirportScene
                  card={turn.forms ? turn.number : undefined}
                  cast={turn.cast}
                  spot={spot}
                />
              )}
            </Box>
            <Stack
              alignItems="center"
              direction="row"
              spacing={1.5}
              sx={{ my: 1 }}
            >
              {m === "gate" && <Clicker count={shown} />}
              <Stack direction="row" flexWrap="wrap" gap={0.75}>
                {m === "gate" && (
                  <Chip color="primary" label={`Lane ${state.lane}`} />
                )}
                <Chip color="primary" label={`Interval ${state.interval}`} />
                <Chip label={SHIFTS[state.shift]} />
                {m === "airport" &&
                  // Mew 11/30: the card number is the Clicker # at the Airport
                  (turn?.forms ? (
                    <Chip
                      color="secondary"
                      label={`🎫 Interval card #${turn.number}`}
                    />
                  ) : (
                    <Chip
                      label="Cards come from your Shift Lead"
                      variant="outlined"
                    />
                  ))}
              </Stack>
            </Stack>

            {phase === "decide" && (
              <Stack
                direction={{ sm: "row", xs: "column" }}
                spacing={1}
                sx={{ mb: 1 }}
              >
                {(m === "gate" ? GATE_MOVES : AIRPORT_MOVES).map((b) => (
                  <Button
                    key={b.move}
                    onClick={() => decide(b.move)}
                    size="large"
                    sx={{ flex: 1 }}
                    variant="contained"
                  >
                    {b.label((state?.clicker ?? 0) + 1)}
                  </Button>
                ))}
              </Stack>
            )}

            {phase === "forms" && (
              <Box sx={{ mb: 2 }}>
                <Typography sx={{ mb: 1 }} variant="subtitle1">
                  ✏️ Fill in the top of{" "}
                  {forms.length > 1
                    ? `each of the ${forms.length} forms`
                    : "the form"}
                </Typography>
                {forms.length > 1 && (
                  <Tabs
                    onChange={(_, v) => setFormTab(v)}
                    sx={{ mb: 1 }}
                    value={formTab}
                    variant="scrollable"
                  >
                    {forms.map((_, i) => (
                      <Tab
                        key={i}
                        label={`Form ${i + 1}${problems.some((p) => p.form === i) ? " ⚠️" : ""}`}
                        value={i}
                      />
                    ))}
                  </Tabs>
                )}
                <PaperForm
                  flags={
                    hint
                      ? problems
                          .filter((p) => p.form === formTab || p.form < 0)
                          .map((p) => p.field)
                      : []
                  }
                  key={formTab}
                  onChange={(f) => {
                    const next = forms.map((x, i) => (i === formTab ? f : x));
                    // Mew 11/30: once Form 1's top is right, fill it in on the
                    // car's other forms; Person # and veto stay per person.
                    // Only blanks are filled, so it never undoes what was
                    // written on another form
                    if (formTab === 0 && topRight(f))
                      for (let i = 1; i < next.length; i++) {
                        const o = next[i];
                        next[i] = {
                          ...o,
                          lane: o.lane ?? f.lane,
                          number: o.number ?? f.number,
                          person: [o.person[0], o.person[1] ?? f.person[1]],
                          port: o.port || f.port,
                          shift: o.shift || f.shift,
                        };
                      }
                    setForms(next);
                  }}
                  value={forms[formTab]}
                />
                {forms.length > 1 && (
                  <Typography
                    color="text.secondary"
                    sx={{ mt: 1 }}
                    variant="body2"
                  >
                    Get Form 1&apos;s top right and the same top is filled in on
                    the other forms. Then add each person&apos;s Person # and
                    any veto.
                  </Typography>
                )}
                {problems.length > 0 && (
                  <Alert
                    action={
                      !hint && (
                        <Button
                          color="inherit"
                          onClick={() => setHint(true)}
                          size="small"
                        >
                          Hint
                        </Button>
                      )
                    }
                    severity="warning"
                    sx={{ mt: 1 }}
                  >
                    {whereWrong}
                    {hint &&
                      [
                        ...new Set(
                          problems
                            .filter((p) => p.form === formTab || p.form < 0)
                            .map((p) => p.msg)
                        ),
                      ].map((msg) => <div key={msg}>• {msg}</div>)}
                  </Alert>
                )}
                <Button
                  fullWidth
                  onClick={handIn}
                  sx={{ mt: 1 }}
                  variant="contained"
                >
                  {forms.length > 1
                    ? "Fold all forms together and place in the sampling bag"
                    : "Fold the form and place it in the sampling bag"}
                </Button>
              </Box>
            )}

            {phase === "forms" ? (
              <Box component="details" sx={{ mb: 1 }}>
                <Box
                  component="summary"
                  sx={{ color: "text.secondary", cursor: "pointer" }}
                >
                  Show the conversation
                </Box>
                {chatList}
              </Box>
            ) : (
              chatList
            )}

            {phase === "talk" && options.length > 0 && (
              <Stack spacing={1} sx={{ mb: 1 }}>
                <Typography variant="subtitle2">You say…</Typography>
                {options.map((o) => (
                  <Button
                    key={o.text}
                    onClick={() => choose(o)}
                    sx={{
                      justifyContent: "flex-start",
                      textAlign: "left",
                      textTransform: "none",
                    }}
                    variant="outlined"
                  >
                    {o.text}
                  </Button>
                ))}
              </Stack>
            )}

            {phase === "done" && (
              <Box sx={{ mb: 2 }}>
                <Alert severity={clean ? "success" : "info"} sx={{ mb: 1 }}>
                  {SCENARIOS[m][turn.scenario]}
                  {clean
                    ? ` ✓${asides.length ? ` Counted, even with ${[...new Set(asides)].join(", ")}: that's not what this one is about.` : ""}`
                    : // Mew 11/30: the old "slip" wording was unclear
                      `: done, but not on the first try (${[...new Set(redos)].join(", ")}). It only counts as handled when you get it right the first time, so you'll see this situation again later.`}
                </Alert>
                <Button
                  fullWidth
                  onClick={() => start(m, state)}
                  size="large"
                  variant="contained"
                >
                  {m === "gate" ? "Next vehicle 🚗" : "Next passenger 🧳"}
                </Button>
              </Box>
            )}
            <div ref={end} />

            <Box sx={{ mt: 2 }}>
              <LinearProgress
                aria-label="Completeness"
                sx={{ height: 10, borderRadius: 5 }}
                value={pct}
                variant="determinate"
              />
              <Typography color="text.secondary" variant="body2">
                {pct}% of situations handled
                {state.answered
                  ? ` · ${Math.round((100 * state.correct) / state.answered)}% clean`
                  : ""}
              </Typography>
            </Box>
            {(completedAt || isComplete(m, state)) && (
              <Alert severity="success" sx={{ my: 1 }}>
                {m === "gate" ? "Gate" : "Airport"} module complete, recorded on
                your account. Keep playing as long as you like.
              </Alert>
            )}
            <Stack direction="row" spacing={1} sx={{ my: 1 }}>
              <Button onClick={() => setPaused(true)} variant="outlined">
                Pause
              </Button>
              <Button onClick={() => setIntro(true)}>How to play</Button>
              <Button color="error" onClick={restart}>
                Restart
              </Button>
            </Stack>
            <Stack
              component="ul"
              spacing={0.25}
              sx={{ listStyle: "none", m: 0, pl: 0 }}
            >
              {Object.entries(SCENARIOS[m]).map(([id, label]) => (
                <Typography component="li" key={id} variant="body2">
                  {state.done[id] ? "✅ " : "⬜ "}
                  {label}
                </Typography>
              ))}
            </Stack>
            <Typography color="text.secondary" sx={{ mt: 2 }} variant="body2">
              Practice only: on shift, your Shift Lead assigns your lane and
              interval (real intervals go up to 8). Progress saves after each{" "}
              {m === "gate" ? "vehicle" : "passenger"}.
            </Typography>
          </>
        )}
      </Container>
      <Dialog open={intro}>
        <DialogContent>
          <Typography gutterBottom variant="h6">
            How to play
          </Typography>
          <Stack component="ul" spacing={1} sx={{ m: 0, pl: 2.5 }}>
            <li>
              You&apos;re a Census random sampler.{" "}
              {m === "gate"
                ? "Vehicles roll up one at a time: wave and click, wave without clicking, or stop and sample, by your clicker and interval."
                : "Passengers come to you one at a time: sample the ones with an interval card."}
            </li>
            <li>
              When you talk with people, pick what you&apos;d say.{" "}
              <strong>
                There can be more than one right answer, and more than one wrong
                one.
              </strong>{" "}
              Pick the right one that sounds most like you.
            </li>
            <li>Then fill out the paper forms. Stuck? Tap Hint.</li>
            <li>
              The checklist below fills as you handle each situation, and your
              progress saves to your account.
            </li>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setIntro(false)} variant="contained">
            Let&apos;s go
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog open={Boolean(lead) && !intro}>
        <DialogContent>
          <Stack alignItems="flex-start" direction="row" spacing={2}>
            <Box sx={{ fontSize: 48, lineHeight: 1 }}>📋</Box>
            <Box>
              <Typography color="text.secondary" variant="caption">
                Your Shift Lead
              </Typography>
              <Typography>{lead?.text}</Typography>
            </Box>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => lead?.go()} variant="contained">
            Got it
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog open={paused}>
        <DialogContent>
          <Typography>
            Paused. Your progress is saved to your account, so you can also come
            back later.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPaused(false)} variant="contained">
            Resume
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};
