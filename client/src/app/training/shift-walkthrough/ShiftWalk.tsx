"use client";

import {
  Alert,
  Box,
  Button,
  Container,
  LinearProgress,
  Stack,
  Typography,
} from "@mui/material";
import NextLink from "next/link";
import { useEffect, useRef, useState } from "react";

import { StopArt } from "@/app/training/shift-walkthrough/art";
import { useGameProgress } from "@/app/training/useGameProgress";
import { Loading } from "@/components/general/Loading";
import { Hero } from "@/components/layout/Hero";
import { PRACTICE_GAMES } from "@/lib/practiceGames";
import {
  answerStop,
  newWalk,
  type Stop,
  stopById,
  STOPS,
} from "@/lib/shiftWalk";

// #969: a whole Random Sampling shift, one stop and one decision at a time.
// Where a stop has its own practice game, you can go and play it: your place
// in the walk is saved.

const Games = ({ stop }: { stop: Stop }) => (
  <>
    {stop.games?.map((g) =>
      PRACTICE_GAMES.some((p) => p.href === g.href) ? (
        <Button
          component={NextLink}
          href={g.href}
          key={g.href}
          sx={{ mb: 1, mr: 1 }}
          variant="outlined"
        >
          Play the {g.name} game
        </Button>
      ) : (
        <Typography
          color="text.secondary"
          key={g.href}
          sx={{ mb: 1 }}
          variant="body2"
        >
          This stop also has a {g.name} practice game, which is not open yet.
        </Typography>
      )
    )}
  </>
);

export const ShiftWalk = () => {
  const { completedAt, error, save, state } = useGameProgress("shift", newWalk);
  // the stop just answered stays on screen until "Next stop"
  const [picked, setPicked] = useState<{ choice: number; id: string } | null>(
    null
  );
  const heading = useRef<HTMLHeadingElement>(null);
  const feedback = useRef<HTMLDivElement>(null);
  const moved = useRef(false);

  const stop = stopById(picked?.id ?? state?.queue[0]);
  const chosen = picked && stop ? stop.options[picked.choice] : null;
  const right = chosen !== null && !chosen.why;
  const done = !!state && !stop;

  // each new stop, and the end, takes focus so it is read out and in view
  useEffect(() => {
    if (!moved.current) return;
    heading.current?.scrollIntoView({ block: "start" });
    heading.current?.focus({ preventScroll: true });
  }, [stop?.id, done]);
  useEffect(() => {
    if (picked) feedback.current?.scrollIntoView({ block: "nearest" });
  }, [picked]);

  const choose = (choice: number) => {
    setPicked({ choice, id: stop!.id });
    save(answerStop(state!, choice));
  };
  const next = () => {
    moved.current = true;
    setPicked(null);
  };

  const head = (text: string) => (
    <Typography
      component="h2"
      ref={heading}
      sx={{ outlineOffset: 4, scrollMarginTop: 128 }}
      tabIndex={-1}
      variant="h6"
    >
      {text}
    </Typography>
  );

  return (
    <>
      <Hero
        imageStyles={{
          backgroundImage: "url(/banners/question-seamless.jpg)",
          backgroundSize: "300px 300px",
        }}
        text="Walk a shift"
      />
      <Container
        component="main"
        maxWidth="sm"
        sx={{ mb: 6, px: { xs: 1, sm: 2 } }}
      >
        {error === "save" && (
          <Alert severity="warning" sx={{ mb: 2 }}>
            That didn&apos;t save. Check the connection; your next answer tries
            again.
          </Alert>
        )}
        {error === "load" ? (
          <Alert severity="error">
            Couldn&apos;t load your progress. Reload the page to try again.
          </Alert>
        ) : !state ? (
          <Loading />
        ) : !stop ? (
          <>
            {head("Back at Census Lab: shift walked")}
            {completedAt && (
              <Alert severity="success" sx={{ my: 1 }}>
                You have finished the walk-through. It is recorded on your
                account.
              </Alert>
            )}
            {state.missed.length ? (
              <>
                <Typography>Worth another look:</Typography>
                <Box component="ul" sx={{ mt: 1 }}>
                  {STOPS.filter((s) => state.missed.includes(s.id)).map((s) => (
                    <li key={s.id}>
                      <Typography sx={{ mb: 1 }}>
                        <strong>{s.title}.</strong> {s.rule} ({s.cite})
                      </Typography>
                    </li>
                  ))}
                </Box>
              </>
            ) : (
              <Typography sx={{ my: 1 }}>
                Every stop right the first time.
              </Typography>
            )}
            <Stack direction="row" flexWrap="wrap" gap={1}>
              <Button
                onClick={() => {
                  moved.current = true;
                  save(newWalk());
                }}
                variant="contained"
              >
                Walk it again
              </Button>
              <Button component={NextLink} href="/training" variant="outlined">
                Back to Training
              </Button>
            </Stack>
          </>
        ) : (
          <>
            {state.queue.length === STOPS.length && !picked && (
              <Typography sx={{ mb: 1 }}>
                One Gate Road sampling shift, from Census Lab and back, with one
                decision at each stop.
              </Typography>
            )}
            <Typography color="text.secondary" variant="body2">
              {STOPS.length - state.queue.length} of {STOPS.length} stops done
              {state.missed.includes(stop.id) &&
                !state.tried &&
                !picked &&
                " · once more, a stop you missed"}
            </Typography>
            <LinearProgress
              aria-label="Stops done"
              sx={{ my: 1 }}
              value={(100 * (STOPS.length - state.queue.length)) / STOPS.length}
              variant="determinate"
            />
            {head(stop.title)}
            <Typography color="text.secondary" sx={{ mb: 1 }} variant="body2">
              {stop.place}
            </Typography>
            <StopArt id={stop.id} key={stop.id} />
            <Typography sx={{ my: 1 }}>{stop.story}</Typography>
            <Stack spacing={1}>
              {stop.options.map((o, i) => (
                <Button
                  aria-pressed={picked?.choice === i}
                  disabled={right && picked!.choice !== i}
                  key={o.text}
                  onClick={() => !right && choose(i)}
                  sx={{ justifyContent: "flex-start", textAlign: "left" }}
                  variant={picked?.choice === i ? "contained" : "outlined"}
                >
                  {o.text}
                </Button>
              ))}
            </Stack>
            <Box aria-live="polite" ref={feedback} sx={{ mt: 1 }}>
              {chosen?.why && (
                <Alert severity="warning">{chosen.why} Try again.</Alert>
              )}
              {right && (
                <>
                  <Alert severity="success" sx={{ mb: 1 }}>
                    {stop.rule} ({stop.cite})
                  </Alert>
                  <Games stop={stop} />
                  <Box>
                    <Button autoFocus onClick={next} variant="contained">
                      {state.queue.length ? "Next stop" : "Finish"}
                    </Button>
                  </Box>
                </>
              )}
            </Box>
          </>
        )}
      </Container>
    </>
  );
};
