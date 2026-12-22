"use client";

import {
  Alert,
  AlertTitle,
  Box,
  Button,
  Stack,
  Typography,
} from "@mui/material";
import { useEffect, useRef, useState } from "react";

import { isNext, type OrderStep } from "@/lib/tapOrder";

// Tap the steps in order (no dragging, so it works the same by touch and
// keyboard). A wrong tap says so at once. Give it a new key for each turn.
export const TapInOrder = ({
  ask,
  cite,
  hint,
  onNext,
  steps,
}: {
  ask: string;
  cite: string;
  hint?: string;
  onNext: (noSlips: boolean) => void;
  steps: OrderStep[]; // in the order they are offered
}) => {
  const [placed, setPlaced] = useState<string[]>([]);
  const [early, setEarly] = useState<string | null>(null);
  const [slips, setSlips] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const pool = useRef<HTMLDivElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const finished = placed.length === steps.length;

  useEffect(() => heading.current?.focus(), []);
  // the tapped button is gone: keep the keyboard on the next thing to tap
  useEffect(() => {
    if (!placed.length) return;
    (finished ? next.current : pool.current?.querySelector("button"))?.focus();
  }, [finished, placed]);

  const tap = (step: OrderStep) => {
    if (isNext(steps, placed, step.id)) {
      setPlaced([...placed, step.id]);
      setEarly(null);
    } else {
      setEarly(step.label);
      setSlips(slips + 1);
    }
  };

  return (
    <>
      <Typography
        component="h2"
        ref={heading}
        sx={{ mb: 1, outline: "none" }}
        tabIndex={-1}
        variant="h6"
      >
        {ask}
      </Typography>
      {hint && (
        <Typography color="text.secondary" sx={{ mb: 1 }}>
          Hint: {hint}
        </Typography>
      )}
      <Box aria-label="In order so far" component="ol" sx={{ pl: 3 }}>
        {placed.map((id) => {
          const s = steps.find((x) => x.id === id)!;
          return (
            <Box component="li" key={id} sx={{ mb: 1 }}>
              <Typography sx={{ fontWeight: 700 }}>{s.label}</Typography>
              {s.why && (
                <Typography color="text.secondary" variant="body2">
                  {s.why}
                </Typography>
              )}
            </Box>
          );
        })}
      </Box>
      <Stack aria-label="Still to place" ref={pool} role="group" spacing={1}>
        {steps
          .filter((s) => !placed.includes(s.id))
          .map((s) => (
            <Button
              key={s.id}
              onClick={() => tap(s)}
              sx={{
                justifyContent: "flex-start",
                minHeight: 48,
                textAlign: "left",
                textTransform: "none",
              }}
              variant="outlined"
            >
              {s.label}
            </Button>
          ))}
      </Stack>
      {early && (
        <Alert role="status" severity="error" sx={{ mt: 2 }}>
          Not yet: “{early}” comes later. What has to happen before it?
        </Alert>
      )}
      {finished && (
        <>
          <Alert role="status" severity={slips ? "warning" : "success"}>
            <AlertTitle>{slips ? "In order now" : "In order"}</AlertTitle>
            <Typography component="p" variant="caption">
              {cite}
              {slips > 0 && ". There was a slip, so this one comes back."}
            </Typography>
          </Alert>
          <Button
            onClick={() => onNext(!slips)}
            ref={next}
            sx={{ mt: 2 }}
            variant="contained"
          >
            Next
          </Button>
        </>
      )}
    </>
  );
};
