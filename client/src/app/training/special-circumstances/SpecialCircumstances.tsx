"use client";

import {
  Alert,
  Box,
  Button,
  Container,
  LinearProgress,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import { useEffect, useRef, useState } from "react";

import {
  AirportScene,
  GateScene,
  type Spot,
} from "@/app/training/sampling-game/art";
import { ChatLog, Replies, useChat } from "@/app/training/sampling-game/chat";
import { useGameProgress } from "@/app/training/useGameProgress";
import { Hero } from "@/components/layout/Hero";
import { type Option, shuffle } from "@/lib/samplingGame";
import {
  LEAD,
  mixedQueue,
  newSpecial,
  nextQueue,
  PARTNER,
  record,
  type Round,
  roundQueue,
  ROUNDS,
  type Scene,
  sceneById,
  SCENES,
  specialComplete,
  type SpecialState,
  WORKED,
} from "@/lib/specialCircumstances";

// #967: the moments that aren't the usual car, as short role-plays. A worked
// example, then rounds (the first two in each come with a tip), then a mixed
// round with no titles or tips. A scene you slip on comes back at the end of
// its round until you handle it right the first time.

interface Run {
  n: number; // scenes played, so a repeat starts afresh
  queue: string[];
  round?: Round; // none = the mixed round
  slipped: string[];
}

const reducedMotion = {
  "@media (prefers-reduced-motion: reduce)": {
    "*": { animation: "none !important", transition: "none !important" },
  },
};

// the drawing: the vehicle (or walk-up) arrives, and leaves when it's over
const Stage = ({ over, scene }: { over: boolean; scene: Scene }) => {
  const [arrived, setArrived] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setArrived(true), 80);
    return () => clearTimeout(t);
  }, []);
  const spot: Spot = !arrived
    ? "away"
    : scene.passes || (over && scene.leaves)
      ? "past"
      : "stopped";
  return (
    <Box
      sx={{
        border: 1,
        borderColor: "divider",
        borderRadius: 1,
        mb: 1,
        overflow: "hidden",
        position: "relative",
        ...reducedMotion,
      }}
    >
      {scene.place === "gate" ? (
        <GateScene
          kind={scene.vehicle}
          lane={2}
          people={scene.cast.length}
          pose="idle"
          spot={spot}
        />
      ) : (
        <AirportScene card={scene.card} cast={scene.cast} spot={spot} />
      )}
      {scene.extra && (
        <Box
          aria-hidden
          sx={{
            bottom: "6%",
            fontSize: { sm: 44, xs: 30 },
            position: "absolute",
            right: "3%",
          }}
        >
          {scene.extra}
        </Box>
      )}
      {scene.dust && (
        <Box
          aria-hidden
          sx={{
            background:
              "linear-gradient(90deg, #cbb489cc, #d8c39a99, #cbb489dd)",
            inset: 0,
            position: "absolute",
          }}
        />
      )}
    </Box>
  );
};

const SceneCard = ({
  guided,
  mixed,
  onDone,
  scene,
}: {
  guided: boolean;
  mixed: boolean;
  onDone: (right: boolean) => void;
  scene: Scene;
}) => {
  const { chat, clearTimers, note, say, setChat, setTyping, typing } =
    useChat();
  const [beat, setBeat] = useState(0);
  const [options, setOptions] = useState<Option[]>([]);
  const [over, setOver] = useState(false);
  const [slipped, setSlipped] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const current = scene.beats[beat];

  useEffect(() => {
    say(scene.beats[beat].npc, () =>
      setOptions(shuffle(Math.random, scene.beats[beat].options))
    );
    return clearTimers;
  }, [beat, clearTimers, say, scene]);

  useEffect(() => {
    // the scene's own start stays in view; follow the chat once it's going
    if (chat.length > 1) end.current?.scrollIntoView({ block: "nearest" });
  }, [chat, options, over]);

  const choose = (o: Option) => {
    setChat((c) => [...c, { kind: "you", ok: o.ok, text: o.text }]);
    if (o.ok) {
      // don't let a late "what they said back" land after what happens next
      clearTimers();
      setTyping(false);
      note(true, current.then);
      setOptions([]);
      if (beat + 1 < scene.beats.length) setBeat(beat + 1);
      else setOver(true);
      return;
    }
    setSlipped(true);
    setOptions((xs) => xs.filter((x) => x !== o));
    note(false, o.why!);
    say(
      [{ by: current.reactBy ?? current.npc[0].by, text: o.react! }],
      () => undefined
    );
  };

  const who = (by: number) =>
    by === LEAD
      ? { face: "📋", name: "Shift Lead" }
      : by === PARTNER
        ? { face: "🥼", name: "Your partner" }
        : scene.cast[by];

  return (
    <Box data-scene={scene.id}>
      {!mixed && (
        <Typography component="h2" variant="h6">
          {scene.title}
        </Typography>
      )}
      <Typography sx={{ mb: 1 }}>{scene.setup}</Typography>
      <Stage over={over} scene={scene} />
      {guided && !over && (
        <Alert icon="💡" severity="info" sx={{ mb: 1 }}>
          {scene.tip}
        </Alert>
      )}
      <ChatLog chat={chat} typing={typing} who={who} />
      {options.length > 0 && (
        <Replies
          label={current.act ? "You…" : "You say…"}
          onPick={choose}
          options={options}
        />
      )}
      {over && (
        <>
          <Alert severity={slipped ? "info" : "success"} sx={{ mb: 1 }}>
            <strong>{scene.rule}</strong>
            <Box>{scene.cite}</Box>
            {slipped && (
              <Box>
                Not right the first time, so this one comes back before the
                round ends.
              </Box>
            )}
          </Alert>
          <Button
            autoFocus
            fullWidth
            onClick={() => onDone(!slipped)}
            size="large"
            variant="contained"
          >
            Next
          </Button>
        </>
      )}
      <div ref={end} />
    </Box>
  );
};

// the worked example: each reply shown with how it lands, one at a time
const Worked = ({ onDone }: { onDone: () => void }) => {
  const [step, setStep] = useState(0);
  return (
    <Box>
      <Typography component="h2" variant="h6">
        Worked example
      </Typography>
      <Typography sx={{ mb: 1 }}>{WORKED.setup}</Typography>
      <Paper sx={{ bgcolor: "#f7f2eb", mb: 1, p: 1.5 }} variant="outlined">
        “{WORKED.npc}”
      </Paper>
      <Stack aria-live="polite" spacing={1} sx={{ mb: 1 }}>
        {WORKED.options.slice(0, step).map((o) => (
          <Alert key={o.text} severity={o.ok ? "success" : "warning"}>
            <strong>“{o.text}”</strong>
            <Box>{o.why}</Box>
          </Alert>
        ))}
      </Stack>
      {step < WORKED.options.length ? (
        <Stack direction="row" spacing={1}>
          <Button onClick={() => setStep(step + 1)} variant="contained">
            {step ? "Another answer" : "What could you say?"}
          </Button>
          <Button onClick={onDone}>Skip the example</Button>
        </Stack>
      ) : (
        <>
          <Typography sx={{ mb: 1 }}>
            Often more than one reply is fine. In the role-plays, pick the good
            one that sounds most like you. ({WORKED.cite})
          </Typography>
          <Button autoFocus onClick={onDone} variant="contained">
            Start playing
          </Button>
        </>
      )}
    </Box>
  );
};

const handled = (s: SpecialState, r: Round) =>
  r.scenes.filter((x) => s.done.includes(x.id)).length;

export const SpecialCircumstances = () => {
  const { completedAt, error, save, state } = useGameProgress(
    "special",
    newSpecial
  );
  const [picked, setView] = useState<
    "debrief" | "demo" | "menu" | "play" | null
  >(null);
  const [run, setRun] = useState<Run | null>(null);

  const hero = (
    <Hero
      imageStyles={{
        backgroundImage: "url(/banners/question-seamless.jpg)",
        backgroundSize: "300px 300px",
      }}
      text="Special Circumstances"
    />
  );
  const body = (children: React.ReactNode) => (
    <>
      {hero}
      <Container
        component="main"
        maxWidth="sm"
        sx={{ mb: 6, px: { xs: 1, sm: 2 } }}
      >
        {children}
      </Container>
    </>
  );

  if (error === "load") {
    return body(
      <Alert severity="error">
        Couldn&apos;t load your progress. Check your connection and reload.
      </Alert>
    );
  }
  if (!state) return body(<LinearProgress />);

  // a first visit opens on the worked example
  const view =
    picked ??
    (state.done.length || Object.keys(state.missed).length ? "menu" : "demo");
  const complete = Boolean(completedAt) || specialComplete(state);

  const play = (round?: Round) => {
    setRun({
      n: 0,
      queue: round ? roundQueue(round, state) : mixedQueue(state),
      round,
      slipped: [],
    });
    setView("play");
  };

  const next = (right: boolean) => {
    const id = run!.queue[0];
    save(record(state, id, right));
    const queue = nextQueue(run!.queue, right);
    setRun({
      ...run!,
      n: run!.n + 1,
      queue,
      slipped:
        right || run!.slipped.includes(id)
          ? run!.slipped
          : [...run!.slipped, id],
    });
    if (!queue.length) setView("debrief");
    window.scrollTo(0, 0);
  };

  const upNext = ROUNDS.find(
    (r) => r !== run?.round && handled(state, r) < r.scenes.length
  );

  return body(
    <>
      {error === "save" && (
        <Alert severity="warning" sx={{ mb: 1 }}>
          Couldn&apos;t save just now. Keep playing: your next answer tries
          again.
        </Alert>
      )}

      {view === "demo" && <Worked onDone={() => play(ROUNDS[0])} />}

      {view === "menu" && (
        <>
          <Typography sx={{ mb: 2 }}>
            Short role-plays for the moments that aren&apos;t the usual car.
            Pick what you&apos;d say or do, and see what happens. Each round
            takes a few minutes.
          </Typography>
          {complete && (
            <Alert severity="success" sx={{ mb: 2 }}>
              All situations handled, recorded on your account. Keep practicing
              as long as you like.
            </Alert>
          )}
          <Stack spacing={1} sx={{ mb: 2 }}>
            {complete && (
              <Button onClick={() => play()} size="large" variant="contained">
                Mixed round
              </Button>
            )}
            {ROUNDS.map((r) => (
              <Button
                key={r.id}
                onClick={() => play(r)}
                size="large"
                sx={{ justifyContent: "space-between", textTransform: "none" }}
                variant="outlined"
              >
                <span>{r.title}</span>
                <span>
                  {handled(state, r) === r.scenes.length ? "✅ " : ""}
                  {handled(state, r)} of {r.scenes.length}
                </span>
              </Button>
            ))}
          </Stack>
          <Button onClick={() => setView("demo")}>Worked example</Button>
          <Typography color="text.secondary" sx={{ mt: 2 }} variant="body2">
            From the 2026 Random Sampling Guide and course. On shift, your Shift
            Lead helps with anything unusual.
          </Typography>
        </>
      )}

      {view === "play" && run && run.queue.length > 0 && (
        <>
          <Stack
            alignItems="center"
            direction="row"
            justifyContent="space-between"
          >
            <Typography color="text.secondary" variant="body2">
              {run.round?.title ?? "Mixed round"} · {run.queue.length} to go
            </Typography>
            <Button onClick={() => setView("menu")} size="small">
              All rounds
            </Button>
          </Stack>
          <SceneCard
            guided={
              !!run.round &&
              run.round.scenes.findIndex((x) => x.id === run.queue[0]) < 2
            }
            key={run.n}
            mixed={!run.round}
            onDone={next}
            scene={sceneById(run.queue[0])}
          />
        </>
      )}

      {view === "debrief" && run && (
        <>
          <Typography component="h2" sx={{ mb: 1 }} variant="h6">
            {run.round ? `Round done: ${run.round.title}` : "Mixed round done"}
          </Typography>
          {run.slipped.length ? (
            <>
              <Typography sx={{ mb: 1 }}>Worth another look:</Typography>
              <Stack spacing={1} sx={{ mb: 2 }}>
                {run.slipped.map(sceneById).map((s) => (
                  <Paper key={s.id} sx={{ p: 1.5 }} variant="outlined">
                    <Typography variant="subtitle2">{s.title}</Typography>
                    <Typography variant="body2">{s.rule}</Typography>
                    <Typography color="text.secondary" variant="caption">
                      {s.cite}
                    </Typography>
                  </Paper>
                ))}
              </Stack>
            </>
          ) : (
            <Alert severity="success" sx={{ mb: 2 }}>
              Every one right the first time.
            </Alert>
          )}
          {complete && (
            <Alert severity="success" sx={{ mb: 2 }}>
              All {SCENES.length} situations handled, recorded on your account.
            </Alert>
          )}
          <Stack direction="row" spacing={1}>
            {upNext && (
              <Button
                autoFocus
                onClick={() => play(upNext)}
                variant="contained"
              >
                Next: {upNext.title}
              </Button>
            )}
            <Button onClick={() => setView("menu")} variant="outlined">
              All rounds
            </Button>
          </Stack>
        </>
      )}
    </>
  );
};
