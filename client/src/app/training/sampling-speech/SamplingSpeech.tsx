"use client";

import {
  Alert,
  Box,
  Button,
  Checkbox,
  Container,
  FormControl,
  FormControlLabel,
  FormGroup,
  FormLabel,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
  useMediaQuery,
} from "@mui/material";
import { useEffect, useRef, useState } from "react";
import useSWR from "swr";

import {
  MAX_SECONDS,
  useRecorder,
} from "@/app/training/sampling-speech/useRecorder";
import { Hero } from "@/components/layout/Hero";
import {
  linesFor,
  missedPoints,
  type Point,
  pointsFor,
  type Site,
} from "@/lib/samplingSpeech";
import { fetcherGet } from "@/utils/fetcher";

// #969 / #841: say the sampling speech out loud. Read it off the screen like a
// teleprompter, record yourself, play it back and tick what you said. The
// recording never leaves the device; only "finished" is saved.

type View = "cues" | "full" | "hidden";
const READ_SECONDS = 60; // one unhurried read of the whole script

const NEXT: Record<View, string> = {
  cues: "Next: say it with the script hidden.",
  full: "Next: try it with key words only.",
  hidden: "You have it. Say it once more on the way to your shift.",
};

const clock = (s: number) =>
  `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const day = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", {
    dateStyle: "long",
    timeZone: "America/Los_Angeles",
  });

export const SamplingSpeech = () => {
  const [site, setSite] = useState<Site>("gate");
  const [view, setView] = useState<View>("full");
  const [soundOnly, setSoundOnly] = useState(false);
  const [scrollPick, setScrollPick] = useState<boolean | null>(null);
  const [said, setSaid] = useState<string[]>([]);
  const [missed, setMissed] = useState<Point[] | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const still = useMediaQuery("(prefers-reduced-motion: reduce)");
  const scrolling = scrollPick ?? !still;
  const { seconds, start, state, stop, stream, take } = useRecorder();
  const recording = state === "recording";
  const prompter = useRef<HTMLDivElement>(null);
  const controls = useRef<HTMLDivElement>(null);
  const { data, mutate } = useSWR<{ completedAt: string | null }>(
    "/api/training/speech",
    fetcherGet
  );

  // Stop, the camera and the script on one screen, also on a phone
  useEffect(() => {
    if (recording) controls.current?.scrollIntoView();
  }, [recording]);

  // the teleprompter creeps down while recording
  useEffect(() => {
    const el = prompter.current;
    if (!recording || !scrolling || !el) return;
    let top = 0;
    el.scrollTop = 0;
    const t = setInterval(() => {
      top += (el.scrollHeight - el.clientHeight) / (READ_SECONDS * 10);
      el.scrollTop = top;
    }, 100);
    return () => {
      clearInterval(t);
      el.scrollTop = 0;
    };
  }, [recording, scrolling]);

  const again = new Set(missed?.map((p) => p.line));
  const lines = linesFor(site);

  const record = () => {
    if (recording) return stop();
    setSaid([]);
    start(!soundOnly);
  };

  const check = async () => {
    const left = missedPoints(site, said);
    setMissed(left);
    setSaveFailed(false);
    if (left.length) return;
    const res = await fetch("/api/training/speech", {
      body: JSON.stringify({ points: said, site }),
      method: "POST",
    }).catch(() => null);
    if (res?.ok) mutate(await res.json(), { revalidate: false });
    else setSaveFailed(true);
  };

  return (
    <>
      <Hero
        imageStyles={{
          backgroundImage: "url(/banners/question-seamless.jpg)",
          backgroundSize: "300px 300px",
        }}
        text="Sampling speech"
      />
      <Container component="main" maxWidth="md">
        <Typography sx={{ mb: 2 }}>
          Saying it out loud is the practice. Read it here, record yourself,
          play it back and tick what you said. Make it your own so it sounds
          natural, and keep the words marked must say.
        </Typography>
        <Alert severity="info" sx={{ mb: 2 }}>
          Your recording stays on this device. It is never uploaded or saved,
          and it is gone when you leave this page. Only your finished checklist
          is saved to your account.
        </Alert>
        {data?.completedAt && (
          <Alert severity="success" sx={{ mb: 2 }}>
            You finished this practice on {day(data.completedAt)}.
          </Alert>
        )}

        <Stack direction="row" flexWrap="wrap" sx={{ gap: 2, mb: 2 }}>
          <ToggleButtonGroup
            aria-label="Where you are sampling"
            exclusive
            onChange={(_, v: Site | null) => {
              if (!v) return;
              setSite(v);
              setSaid([]);
              setMissed(null);
            }}
            value={site}
          >
            <ToggleButton value="gate">Gate</ToggleButton>
            <ToggleButton value="airport">Airport</ToggleButton>
          </ToggleButtonGroup>
          <ToggleButtonGroup
            aria-label="How much of the script to show"
            exclusive
            onChange={(_, v: View | null) => v && setView(v)}
            value={view}
          >
            <ToggleButton value="full">Full script</ToggleButton>
            <ToggleButton value="cues">Key words</ToggleButton>
            <ToggleButton value="hidden">From memory</ToggleButton>
          </ToggleButtonGroup>
        </Stack>

        <Stack direction="row" flexWrap="wrap" sx={{ columnGap: 2, mb: 1 }}>
          <FormControlLabel
            control={
              <Checkbox
                checked={soundOnly}
                disabled={recording}
                onChange={(e) => setSoundOnly(e.target.checked)}
              />
            }
            label="Sound only"
          />
          <FormControlLabel
            control={
              <Checkbox
                checked={scrolling}
                onChange={(e) => setScrollPick(e.target.checked)}
              />
            }
            label="Scroll the script while I record"
          />
        </Stack>

        <Stack
          alignItems="center"
          direction="row"
          ref={controls}
          sx={{ gap: 2, mb: 1, scrollMarginTop: 72 }}
        >
          <Button
            color={recording ? "error" : "primary"}
            onClick={record}
            size="large"
            variant="contained"
          >
            {recording ? "Stop" : take ? "Record again" : "Record"}
          </Button>
          {recording && (
            <Typography aria-hidden="true">
              {clock(seconds)} of {clock(MAX_SECONDS)}
            </Typography>
          )}
        </Stack>
        <Typography role="status" sx={{ mb: 1 }}>
          {state === "starting" && "Asking for your microphone…"}
          {recording && "Recording. Say the speech, then press Stop."}
          {state === "idle" &&
            take &&
            "Your take is ready. Play it back and tick what you said."}
        </Typography>
        {state === "blocked" && (
          <Alert severity="warning" sx={{ mb: 2 }}>
            This device can&apos;t record, or the camera or microphone is
            blocked. Practise aloud and tick the checklist instead. To record,
            allow access in your browser (or try Sound only) and press Record.
          </Alert>
        )}
        {recording && Boolean(stream?.getVideoTracks().length) && (
          <Box
            aria-label="Camera preview"
            autoPlay
            component="video"
            muted
            playsInline
            ref={(el: HTMLVideoElement | null) => {
              if (el && el.srcObject !== stream) el.srcObject = stream;
            }}
            sx={{
              display: "block",
              height: 160,
              mb: 1,
              transform: "scaleX(-1)",
            }}
          />
        )}
        {take &&
          (take.video ? (
            <Box
              aria-label="Your take"
              component="video"
              controls
              playsInline
              src={take.url}
              sx={{ display: "block", maxHeight: 280, maxWidth: 1, mb: 2 }}
            />
          ) : (
            <Box
              aria-label="Your take"
              component="audio"
              controls
              src={take.url}
              sx={{ display: "block", mb: 2, width: 1 }}
            />
          ))}

        <Box
          aria-label="Script"
          ref={prompter}
          role="region"
          sx={{
            bgcolor: "grey.900",
            borderRadius: 1,
            color: "common.white",
            fontSize: { sm: "1.5rem", xs: "1.25rem" },
            lineHeight: 1.6,
            maxHeight: "45vh",
            mb: 3,
            overflowY: "auto",
            p: 2,
          }}
          tabIndex={0}
        >
          {view === "hidden" ? (
            <p>
              From memory. Switch to Key words if you get stuck, then come back.
            </p>
          ) : (
            lines.map((l) => (
              <Box
                component="p"
                key={l.id}
                sx={{
                  borderLeft: again.has(l.id)
                    ? "4px solid"
                    : "4px solid transparent",
                  borderColor: again.has(l.id) ? "warning.main" : undefined,
                  fontStyle: l.action ? "italic" : undefined,
                  opacity: l.action ? 0.75 : 1,
                  my: 1.5,
                  pl: 1,
                }}
              >
                {again.has(l.id) && <strong>Practise: </strong>}
                {view === "cues" ? l.cue : l.action ? `(${l.text})` : l.text}
              </Box>
            ))
          )}
        </Box>

        <FormControl component="fieldset" sx={{ display: "block", mb: 2 }}>
          <FormLabel component="legend">
            Did you say it? Tick each one you hear in your take.
          </FormLabel>
          <FormGroup>
            {pointsFor(site).map((p) => (
              <FormControlLabel
                control={
                  <Checkbox
                    checked={said.includes(p.id)}
                    onChange={(e) =>
                      setSaid((s) =>
                        e.target.checked
                          ? [...s, p.id]
                          : s.filter((x) => x !== p.id)
                      )
                    }
                  />
                }
                key={p.id}
                label={p.key ? `${p.label} (must say)` : p.label}
              />
            ))}
          </FormGroup>
        </FormControl>
        <Button onClick={check} sx={{ mb: 2 }} variant="outlined">
          Check my list
        </Button>

        {missed && missed.length > 0 && (
          <Alert severity="warning" sx={{ mb: 3 }}>
            Still to practise (Random Sampling guide, Basic Sampler&apos;s
            Script). These lines are marked above:
            <ul>
              {lines
                .filter((l) => again.has(l.id))
                .map((l) => (
                  <li key={l.id}>
                    {missed
                      .filter((p) => p.line === l.id)
                      .map((p) => p.label)
                      .join("; ")}
                    . The line: &ldquo;{l.text}&rdquo;
                  </li>
                ))}
            </ul>
            Record another take.
          </Alert>
        )}
        {missed?.length === 0 && !saveFailed && (
          <Alert severity="success" sx={{ mb: 3 }}>
            Every point is there. {NEXT[view]}
          </Alert>
        )}
        {saveFailed && (
          <Alert severity="error" sx={{ mb: 3 }}>
            That didn&apos;t save. Press Check my list again.
          </Alert>
        )}
      </Container>
    </>
  );
};
