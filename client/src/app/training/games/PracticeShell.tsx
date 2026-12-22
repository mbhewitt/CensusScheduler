"use client";

import {
  Alert,
  Box,
  Button,
  Chip,
  Container,
  LinearProgress,
  Stack,
  Typography,
} from "@mui/material";
import NextLink from "next/link";
import { useEffect, useRef, useState } from "react";

import { useGameProgress } from "@/app/training/useGameProgress";
import { Loading } from "@/components/general/Loading";
import { Hero } from "@/components/layout/Hero";
import { advance, type Mastered } from "@/lib/masteredSet";

interface Item {
  cite: string;
  id: string;
  stage: string;
  topic: string;
}

// The frame every short practice game shares: a worked example, then the
// items in order. A miss goes to the back of the line; right answers are
// saved to the account; the end names what to look at again.
export const PracticeShell = <T extends Item>({
  children,
  doneTitle,
  intro,
  items,
  module,
  title,
}: {
  // draws one turn and calls onNext with whether it was right
  children: (item: T, onNext: (right: boolean) => void) => React.ReactNode;
  doneTitle: string;
  intro: React.ReactNode;
  items: T[];
  module: string;
  title: string;
}) => {
  const { completedAt, error, save, state } = useGameProgress<Mastered>(
    module,
    () => ({ done: [] })
  );
  const [queue, setQueue] = useState<string[] | null>(null);
  const [total, setTotal] = useState(0);
  const [turn, setTurn] = useState(0);
  const [missed, setMissed] = useState<string[]>([]);
  const progress = useRef<HTMLDivElement>(null);

  // each turn takes focus, which alone can leave the question under the fixed
  // header on a phone
  useEffect(
    () => progress.current?.scrollIntoView({ block: "nearest" }),
    [queue]
  );

  // pick up where they left off; everything again once it's all done
  const start = () => {
    const ids = items.map((i) => i.id);
    const left = ids.filter((id) => !state?.done.includes(id));
    const run = left.length ? left : ids;
    setQueue(run);
    setTotal(run.length);
    setMissed([]);
  };

  const answered = (right: boolean) => {
    const id = queue![0];
    if (!right) setMissed((m) => (m.includes(id) ? m : [...m, id]));
    else if (!state!.done.includes(id)) save({ done: [...state!.done, id] });
    setQueue(advance(queue!, right));
    setTurn(turn + 1);
  };

  const item = items.find((i) => i.id === queue?.[0]);

  return (
    <>
      <Hero
        imageStyles={{
          backgroundImage: "url(/banners/question-seamless.jpg)",
          backgroundSize: "300px 300px",
        }}
        text={title}
      />
      <Container
        component="main"
        maxWidth="sm"
        sx={{ mb: 6, px: { xs: 1, sm: 2 } }}
      >
        {error === "save" && (
          <Alert severity="warning" sx={{ mb: 2 }}>
            That didn&apos;t save. Check the connection; your next right answer
            tries again.
          </Alert>
        )}
        {error === "load" ? (
          <Alert severity="error">
            Couldn&apos;t load your progress. Reload the page to try again.
          </Alert>
        ) : !state ? (
          <Loading />
        ) : !queue ? (
          <>
            {intro}
            {completedAt && (
              <Alert severity="success" sx={{ mb: 2 }}>
                You have finished this practice. It is recorded on your account.
              </Alert>
            )}
            <Button onClick={start} size="large" variant="contained">
              {completedAt ? "Practice again" : "Start"}
            </Button>
          </>
        ) : !item ? (
          <>
            <Typography component="h2" sx={{ mb: 1 }} variant="h6">
              {doneTitle}
            </Typography>
            {missed.length ? (
              <>
                <Typography>Worth another look:</Typography>
                <Box component="ul" sx={{ mt: 1 }}>
                  {items
                    .filter((i) => missed.includes(i.id))
                    .map((i) => (
                      <li key={i.id}>
                        <Typography>
                          <strong>{i.topic}</strong> ({i.cite})
                        </Typography>
                      </li>
                    ))}
                </Box>
              </>
            ) : (
              <Typography sx={{ mb: 2 }}>
                Every one right the first time.
              </Typography>
            )}
            <Stack direction="row" flexWrap="wrap" gap={1}>
              <Button onClick={() => setQueue(null)} variant="contained">
                Play again
              </Button>
              <Button component={NextLink} href="/training" variant="outlined">
                Back to Training
              </Button>
            </Stack>
          </>
        ) : (
          <>
            <Stack
              alignItems="center"
              direction="row"
              ref={progress}
              spacing={1}
              sx={{ scrollMarginTop: 80 }}
            >
              <Chip label={item.stage} size="small" />
              <Typography color="text.secondary" variant="body2">
                {total - queue.length} of {total} right
              </Typography>
            </Stack>
            <LinearProgress
              aria-label="Progress"
              sx={{ my: 1 }}
              value={(100 * (total - queue.length)) / total}
              variant="determinate"
            />
            <Box key={turn}>{children(item, answered)}</Box>
          </>
        )}
      </Container>
    </>
  );
};
