"use client";

import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  LinearProgress,
  MenuItem,
  Stack,
  Tab,
  Tabs,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import { useEffect, useState } from "react";

import { Hero } from "@/components/layout/Hero";
import {
  checkForm,
  endTurn,
  type FormFields,
  type GameModule,
  type GameState,
  isComplete,
  MARKS,
  meter,
  newState,
  nextTurn,
  SCENARIOS,
  SHIFTS,
  type Turn,
} from "@/lib/samplingGame";

const api = (m: GameModule) => `/api/training/game/${m}`;
const save = (m: GameModule, state: GameState) =>
  fetch(api(m), { body: JSON.stringify({ state }), method: "PUT" })
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null);

const BLANK: FormFields = {
  lane: null,
  mark: "",
  number: null,
  person: null,
  port: "",
  shift: "",
};

// the volunteer section at the top of the sampling form
const TopOfForm = ({
  gate,
  onDone,
}: {
  gate: boolean;
  onDone: (f: FormFields) => void;
}) => {
  const [f, setF] = useState(BLANK);
  const [x, setX] = useState("");
  const [n, setN] = useState("");
  const num = (v: string) => (v.trim() === "" ? null : Number(v));
  const set = (p: Partial<FormFields>) => setF({ ...f, ...p });
  return (
    <Stack spacing={1.5} sx={{ border: 1, borderColor: "divider", p: 1.5 }}>
      <Typography variant="overline">
        A Census Volunteer Will Complete This Section
      </Typography>
      <ToggleButtonGroup
        exclusive
        onChange={(_, v) => set({ port: v ?? "" })}
        size="small"
        value={f.port}
      >
        {["BxB", "Airport", "Gate"].map((p) => (
          <ToggleButton key={p} value={p}>
            {p}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
      <TextField
        label="Shift"
        onChange={(e) => set({ shift: e.target.value })}
        select
        size="small"
        value={f.shift}
      >
        {SHIFTS.map((s) => (
          <MenuItem key={s} value={s}>
            {s}
          </MenuItem>
        ))}
      </TextField>
      <TextField
        label={gate ? "Clicker #" : "Clicker # (interval card #)"}
        onChange={(e) => set({ number: num(e.target.value) })}
        size="small"
        slotProps={{ htmlInput: { inputMode: "numeric" } }}
        value={f.number ?? ""}
      />
      <Stack alignItems="center" direction="row" spacing={1}>
        <TextField
          label="Person"
          onChange={(e) => setX(e.target.value)}
          size="small"
          slotProps={{ htmlInput: { inputMode: "numeric" } }}
          sx={{ width: 90 }}
          value={x}
        />
        <Typography>of</Typography>
        <TextField
          label="Total"
          onChange={(e) => setN(e.target.value)}
          size="small"
          slotProps={{ htmlInput: { inputMode: "numeric" } }}
          sx={{ width: 90 }}
          value={n}
        />
      </Stack>
      <Typography variant="body2">Circle one, if any:</Typography>
      <ToggleButtonGroup
        exclusive
        onChange={(_, v) => set({ mark: v ?? "" })}
        size="small"
        sx={{ flexWrap: "wrap" }}
        value={f.mark}
      >
        {MARKS.filter(Boolean).map((k) => (
          <ToggleButton key={k} value={k}>
            {k}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
      <Typography variant="body2">Lane:</Typography>
      <ToggleButtonGroup
        exclusive
        onChange={(_, v) => set({ lane: v ?? null })}
        size="small"
        sx={{ flexWrap: "wrap" }}
        value={f.lane}
      >
        {Array.from({ length: 10 }, (_, i) => i + 1).map((l) => (
          <ToggleButton key={l} sx={{ minWidth: 40 }} value={l}>
            {l}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
      <Button
        onClick={() =>
          onDone({
            ...f,
            person:
              x.trim() || n.trim() ? [Number(x) || 0, Number(n) || 0] : null,
          })
        }
        variant="contained"
      >
        Done with this form
      </Button>
    </Stack>
  );
};

// #911 (Mew 2026-11-29): practice Random Sampling, one vehicle (Gate) or
// passenger (Airport) at a time, from the 2026 Random Sampling Guide.
// Progress saves to the account after every turn; finishing a module is
// recorded (see /api/training/game).
export const SamplingGame = () => {
  const [m, setM] = useState<GameModule>("gate");
  const [state, setState] = useState<GameState | null>(null);
  const [completedAt, setCompletedAt] = useState<string | null>(null);
  const [turn, setTurn] = useState<Turn | null>(null);
  const [step, setStep] = useState(0);
  const [right, setRight] = useState<boolean[]>([]);
  const [feedback, setFeedback] = useState<{
    good?: string;
    ok: boolean;
    text: string[];
  } | null>(null);
  const [paused, setPaused] = useState(false);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    setState(null);
    setTurn(null);
    fetch(api(m))
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => {
        const s: GameState = d.state ?? newState();
        setCompletedAt(d.completedAt);
        setState(s);
        setTurn(nextTurn(m, s));
        setStep(0);
        setRight([]);
        setFeedback(null);
      })
      .catch(() => setLoadError(true));
  }, [m]);

  if (loadError) {
    return (
      <Container component="main" sx={{ py: 4 }}>
        <Alert severity="error">
          Couldn&apos;t load your progress. Check your connection and reload.
        </Alert>
      </Container>
    );
  }

  const answer = (ok: boolean, text: string[], good?: string) => {
    setRight([...right, ok]);
    setFeedback({ good, ok, text });
  };

  const next = async () => {
    if (!state || !turn) return;
    if (step + 1 < turn.steps.length) {
      setStep(step + 1);
      setFeedback(null);
      return;
    }
    const s = endTurn(m, state, turn, right);
    setState(s);
    setTurn(nextTurn(m, s));
    setStep(0);
    setRight([]);
    setFeedback(null);
    const saved = await save(m, s);
    if (saved) setCompletedAt(saved.completedAt);
  };

  const restart = async () => {
    if (!window.confirm("Start over? Your meter goes back to zero.")) return;
    const s = newState();
    setState(s);
    setTurn(nextTurn(m, s));
    setStep(0);
    setRight([]);
    setFeedback(null);
    await save(m, s);
  };

  const ids = SCENARIOS[m];
  const cur = turn?.steps[step];
  const pct = state ? Math.round(meter(m, state) * 100) : 0;

  return (
    <>
      <Hero
        imageStyles={{
          backgroundImage: "url(/banners/question-seamless.jpg)",
          backgroundSize: "300px 300px",
        }}
        text="Random Sampling practice"
      />
      <Container component="main" maxWidth="sm" sx={{ mb: 6 }}>
        <Tabs onChange={(_, v) => setM(v)} sx={{ mb: 2 }} value={m}>
          <Tab label="Gate" value="gate" />
          <Tab label="Airport" value="airport" />
        </Tabs>
        {!state || !turn || !cur ? (
          <LinearProgress />
        ) : (
          <>
            <Stack direction="row" flexWrap="wrap" gap={1} sx={{ mb: 1 }}>
              <Chip label={`Shift ${state.shift}`} />
              {m === "gate" ? (
                <>
                  <Chip label={`Lane ${state.lane}`} />
                  <Chip label={`Interval ${state.interval}`} />
                  <Chip
                    color="primary"
                    label={`Clicker ${state.clicker}`}
                    variant="outlined"
                  />
                </>
              ) : (
                <Chip label="Interval cards from your Shift Lead" />
              )}
            </Stack>
            <Box sx={{ mb: 2 }}>
              <LinearProgress
                aria-label="Completeness"
                sx={{ height: 8 }}
                value={pct}
                variant="determinate"
              />
              <Typography color="text.secondary" variant="body2">
                {pct}% of situations handled ·{" "}
                {state.answered
                  ? `${Math.round((100 * state.correct) / state.answered)}% right`
                  : "let's go"}
              </Typography>
            </Box>
            {(completedAt || isComplete(m, state)) && (
              <Alert severity="success" sx={{ mb: 2 }}>
                {m === "gate" ? "Gate" : "Airport"} module complete, recorded on
                your account. Keep playing as long as you like.
              </Alert>
            )}

            <Card sx={{ mb: 2 }}>
              <CardContent>
                <Typography sx={{ mb: 1 }} variant="h6">
                  {turn.scene}
                </Typography>
                {cur.say && (
                  <Typography
                    sx={{
                      bgcolor: "action.hover",
                      fontStyle: "italic",
                      mb: 1,
                      p: 1,
                    }}
                  >
                    {cur.say}
                  </Typography>
                )}
                <Typography sx={{ fontWeight: 600, mb: 1 }}>
                  {cur.prompt}
                </Typography>
                {feedback ? (
                  <>
                    <Alert
                      severity={feedback.ok ? "success" : "error"}
                      sx={{ mb: 1 }}
                    >
                      {feedback.text.map((t) => (
                        <div key={t}>{t}</div>
                      ))}
                      {feedback.good && (
                        <div>
                          <strong>A good answer:</strong> {feedback.good}
                        </div>
                      )}
                    </Alert>
                    <Button fullWidth onClick={next} variant="contained">
                      {step + 1 < turn.steps.length ? "Continue" : "Next"}
                    </Button>
                  </>
                ) : cur.kind === "choice" ? (
                  <Stack spacing={1}>
                    {cur.choices.map((c) => (
                      <Button
                        key={c.text}
                        onClick={() =>
                          answer(
                            c.ok,
                            [c.why],
                            c.ok
                              ? undefined
                              : cur.choices.find((o) => o.ok)?.text
                          )
                        }
                        sx={{ justifyContent: "flex-start", textAlign: "left" }}
                        variant="outlined"
                      >
                        {c.text}
                      </Button>
                    ))}
                  </Stack>
                ) : (
                  <TopOfForm
                    gate={m === "gate"}
                    key={`${state.answered}-${step}`}
                    onDone={(f) => {
                      const wrong = checkForm(cur.expect, f);
                      answer(
                        !wrong.length,
                        wrong.length ? wrong : ["The top of the form is right."]
                      );
                    }}
                  />
                )}
              </CardContent>
            </Card>

            <Stack direction="row" spacing={1} sx={{ mb: 2 }}>
              <Button onClick={() => setPaused(true)} variant="outlined">
                Pause
              </Button>
              <Button color="error" onClick={restart}>
                Restart
              </Button>
            </Stack>

            <Typography component="h2" sx={{ mb: 1 }} variant="subtitle1">
              Situations
            </Typography>
            <Stack
              component="ul"
              spacing={0.5}
              sx={{ listStyle: "none", m: 0, pl: 0 }}
            >
              {Object.entries(ids).map(([id, label]) => (
                <Typography component="li" key={id} variant="body2">
                  {state.done[id] ? "✓ " : "○ "}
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
