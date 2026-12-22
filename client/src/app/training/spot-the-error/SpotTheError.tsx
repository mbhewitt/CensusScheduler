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

import { PaperForm } from "@/app/training/sampling-game/PaperForm";
import { useGameProgress } from "@/app/training/useGameProgress";
import { Hero } from "@/components/layout/Hero";
import { type FormField, SHIFTS } from "@/lib/samplingGame";
import {
  type Case,
  caught,
  KINDS,
  level,
  makeCase,
  MAX_WRONG,
  type Mistake,
  MISTAKES,
  newSpot,
  record,
  spotComplete,
  type Where,
} from "@/lib/spotTheError";

// #967: you're checking your team's filled forms before the Shift Lead
// collects them. Tap what's wrong. A worked example, then guided cases, then
// on your own, then mixed; a round is five cases.

const ROUND = 5;

const Rule = ({ kind }: { kind: Mistake }) => (
  <>
    <strong>{MISTAKES[kind].name}.</strong> {MISTAKES[kind].rule} (
    {MISTAKES[kind].cite})
  </>
);

export const SpotTheError = () => {
  const { completedAt, error, save, state } = useGameProgress("spot", newSpot);
  const [got, setGot] = useState<number[]>([]);
  const [wrong, setWrong] = useState(0);
  const [said, setSaid] = useState<{ kind?: Mistake; text?: string } | null>(
    null
  );
  const [checked, setChecked] = useState<Case | null>(null);
  const [debrief, setDebrief] = useState<Mistake[] | null>(null);
  const slipped = useRef<Mistake[]>([]); // missed this round
  const result = useRef<HTMLDivElement>(null);

  // the answers sit above the forms they talk about: bring them into view
  useEffect(() => {
    if (checked) result.current?.scrollIntoView({ block: "start" });
  }, [checked]);

  const body = (children: React.ReactNode) => (
    <>
      <Hero
        imageStyles={{
          backgroundImage: "url(/banners/question-seamless.jpg)",
          backgroundSize: "300px 300px",
        }}
        text="Spot the error"
      />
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

  const complete = Boolean(completedAt) || spotComplete(state);
  const c = checked ?? makeCase(state);
  const example = !checked && level(state.cases) === "example";
  // the case on screen (state has moved on once it's checked)
  const lvl = level(checked ? state.cases - 1 : state.cases);

  const next = () => {
    setChecked(null);
    setGot([]);
    setWrong(0);
    setSaid(null);
    window.scrollTo(0, 0);
  };

  const nextCase = () => {
    // the worked example is state.cases 0, so a round is cases 1-5, 6-10, …
    if ((state.cases - 1) % ROUND === 0) {
      setDebrief([...new Set(slipped.current)]);
      slipped.current = [];
    }
    next();
  };

  const check = () => {
    save(record(state, c, got, wrong));
    setChecked(c);
    setSaid(null);
    slipped.current.push(
      ...c.planted.filter((_, i) => !got.includes(i)).map((p) => p.kind)
    );
  };

  const tap = (field: Where, form = -1) => {
    if (checked || example) return;
    const i = caught(c, field, form);
    if (i >= 0) {
      if (!got.includes(i)) setGot([...got, i]);
      setSaid({ kind: c.planted[i].kind });
      return;
    }
    setWrong(wrong + 1);
    setSaid({
      text:
        form < 0
          ? "The stack has the right number of forms."
          : `That part of form ${form + 1} is right.`,
    });
  };

  const marks = (form: number) => {
    const m: Partial<Record<FormField, "found" | "missed">> = {};
    c.planted.forEach((p, i) => {
      if (!p.forms.includes(form)) return;
      if (example || got.includes(i)) m[p.field as FormField] = "found";
      else if (checked) m[p.field as FormField] = "missed";
    });
    return m;
  };

  const missed = c.planted.filter((_, i) => !got.includes(i));
  const label = [
    c.gate ? "Gate" : "Airport",
    `${c.shift} (${SHIFTS[c.shift]})`,
    ...(c.gate ? [`Lane ${c.lane}`] : []),
    `interval ${c.interval}`,
  ].join(" · ");

  if (debrief) {
    return body(
      <>
        <Typography component="h2" sx={{ mb: 1 }} variant="h6">
          Round done
        </Typography>
        {debrief.length ? (
          <>
            <Typography sx={{ mb: 1 }}>Worth another look:</Typography>
            <Stack spacing={1} sx={{ mb: 2 }}>
              {debrief.map((k) => (
                <Paper key={k} sx={{ p: 1.5 }} variant="outlined">
                  <Typography variant="body2">
                    <Rule kind={k} />
                  </Typography>
                </Paper>
              ))}
            </Stack>
          </>
        ) : (
          <Alert severity="success" sx={{ mb: 2 }}>
            Nothing got past you this round.
          </Alert>
        )}
        {complete && (
          <Alert severity="success" sx={{ mb: 2 }}>
            You&apos;ve caught every kind of mistake: recorded on your account.
          </Alert>
        )}
        <Typography sx={{ mb: 2 }} variant="body2">
          Data Entry checks the same things before keying: shift and lane match
          the envelope label, clicker numbers are multiples of the interval, and
          there is a form for every person except in a full vehicle veto. (Data
          Entry Wiz Guide)
        </Typography>
        <Button autoFocus onClick={() => setDebrief(null)} variant="contained">
          Next round
        </Button>
      </>
    );
  }

  return body(
    <>
      {error === "save" && (
        <Alert severity="warning" sx={{ mb: 1 }}>
          Couldn&apos;t save just now. Keep playing: your next case tries again.
        </Alert>
      )}
      {complete && (
        <Alert severity="success" sx={{ mb: 1 }}>
          You&apos;ve caught every kind of mistake: recorded on your account.
        </Alert>
      )}
      <Typography component="h2" variant="h6">
        {example ? "Worked example" : `Case ${state.cases - (checked ? 1 : 0)}`}
      </Typography>
      <Typography sx={{ mb: 1 }}>
        {example
          ? "Before your Shift Lead collects them, check your team's forms against what really happened. Here is one with its mistake marked."
          : lvl === "guided"
            ? "Tap the part of the form that's wrong. There is one mistake."
            : "Tap anything that's wrong. There may be more than one mistake, or none."}
      </Typography>
      <Paper sx={{ bgcolor: "#f7f2eb", mb: 1, p: 1.5 }} variant="outlined">
        <Typography variant="body2">
          <strong>Your shift:</strong> {label}
        </Typography>
        <Typography>{c.story}</Typography>
      </Paper>

      <Box aria-live="polite" ref={result} sx={{ scrollMarginTop: 72 }}>
        {example &&
          c.planted.map((p) => (
            <Alert key={p.kind} severity="success" sx={{ mb: 1 }}>
              <Rule kind={p.kind} />
            </Alert>
          ))}
        {checked && (
          <>
            <Alert
              severity={
                missed.length || wrong > MAX_WRONG ? "warning" : "success"
              }
              sx={{ mb: 1 }}
            >
              {!c.planted.length
                ? "Nothing was wrong with this one."
                : missed.length
                  ? `You caught ${got.length} of ${c.planted.length}.`
                  : c.planted.length === 1
                    ? "You caught it."
                    : `All ${c.planted.length} caught.`}
              {wrong > MAX_WRONG &&
                " Too many taps on parts that were right, so this case doesn't count: look before you tap."}
            </Alert>
            {missed.map((p) => (
              <Alert key={p.kind} severity="error" sx={{ mb: 1 }}>
                Missed
                {p.forms.length ? ` on form ${p.forms[0] + 1}` : ""}:{" "}
                <Rule kind={p.kind} />
              </Alert>
            ))}
          </>
        )}
      </Box>

      <Stack data-case={state.cases} spacing={2}>
        {c.forms.map((f, i) => (
          <Box aria-label={`Form ${i + 1}`} component="section" key={i}>
            <Typography color="text.secondary" variant="body2">
              Form {i + 1} of {c.forms.length} in the stack · survey questions:{" "}
              <strong>{c.blank[i] ? "left blank" : "filled in"}</strong>
            </Typography>
            <PaperForm
              review={{ marked: marks(i), onTap: (field) => tap(field, i) }}
              value={f}
            />
          </Box>
        ))}
      </Stack>

      <Box
        sx={{
          background: "#fff",
          borderTop: 1,
          borderColor: "divider",
          bottom: 0,
          mt: 1,
          py: 1,
          position: "sticky",
          zIndex: 2,
        }}
      >
        <Typography color="text.secondary" variant="caption">
          {label} · {c.gate ? "vehicle" : "card"} {c.number}
        </Typography>
        <Box role="status">
          {said && (
            <Alert severity={said.kind ? "success" : "info"} sx={{ mb: 1 }}>
              {said.kind ? <Rule kind={said.kind} /> : said.text}
            </Alert>
          )}
        </Box>
        {example ? (
          <Button
            fullWidth
            onClick={() => {
              save({ ...state, cases: 1 });
              next();
            }}
            variant="contained"
          >
            My turn
          </Button>
        ) : !checked ? (
          <Stack direction="row" flexWrap="wrap" gap={1}>
            <Button onClick={() => tap("missing")} size="small">
              A form is missing
            </Button>
            <Button onClick={() => tap("extra")} size="small">
              There&apos;s a form too many
            </Button>
            <Button fullWidth onClick={check} variant="contained">
              I&apos;ve checked it all
            </Button>
          </Stack>
        ) : (
          <Button autoFocus fullWidth onClick={nextCase} variant="contained">
            Next case
          </Button>
        )}
      </Box>

      <Box sx={{ mt: 2 }}>
        <LinearProgress
          aria-label="Mistake types caught"
          sx={{ borderRadius: 5, height: 10 }}
          value={(100 * state.found.length) / KINDS.length}
          variant="determinate"
        />
        <Typography color="text.secondary" variant="body2">
          {state.found.length} of {KINDS.length} kinds of mistake caught.
          Progress saves after each case.
        </Typography>
      </Box>
    </>
  );
};
