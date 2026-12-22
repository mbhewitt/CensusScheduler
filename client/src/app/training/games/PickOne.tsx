"use client";

import { Alert, AlertTitle, Button, Stack, Typography } from "@mui/material";
import { useEffect, useRef, useState } from "react";

export interface PickChoice {
  ok?: boolean;
  text: string;
  why?: string; // why this one is wrong, when `why` isn't enough
}

// One question: pick, hear why, move on. PracticeShell remounts it each turn.
export const PickOne = ({
  ask,
  choices,
  cite,
  hint,
  onNext,
  picture,
  why,
}: {
  ask: string;
  choices: PickChoice[];
  cite: string;
  hint?: string;
  onNext: (right: boolean) => void;
  // a drawing that can also be tapped to answer
  picture?: (pick: (i: number) => void) => React.ReactNode;
  why: string;
}) => {
  const [picked, setPicked] = useState<number | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const right = picked !== null && Boolean(choices[picked].ok);
  const pick = (i: number) => setPicked((p) => p ?? i);

  useEffect(() => heading.current?.focus(), []);
  useEffect(() => next.current?.focus(), [picked]);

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
      {picture?.(pick)}
      <Stack spacing={1} sx={{ my: 2 }}>
        {choices.map((c, i) => (
          <Button
            aria-disabled={picked !== null}
            aria-pressed={picked === i}
            color={
              picked === null
                ? "primary"
                : c.ok
                  ? "success"
                  : picked === i
                    ? "error"
                    : "inherit"
            }
            key={c.text}
            onClick={() => pick(i)}
            sx={{
              justifyContent: "flex-start",
              minHeight: 48,
              textAlign: "left",
              textTransform: "none",
              // the theme paints every contained button pink; the pick has to
              // show right or wrong
              ...(picked === i && {
                "&, &:hover": { bgcolor: c.ok ? "success.dark" : "error.dark" },
              }),
              ...(picked !== null &&
                picked !== i &&
                c.ok && {
                  borderColor: "success.dark",
                  color: "success.dark",
                }),
            }}
            variant={picked === i ? "contained" : "outlined"}
          >
            {c.text}
          </Button>
        ))}
      </Stack>
      {picked !== null && (
        <>
          <Alert role="status" severity={right ? "success" : "error"}>
            <AlertTitle>{right ? "Right" : "Not that one"}</AlertTitle>
            <Typography sx={{ mb: 1 }} variant="body2">
              {(!right && choices[picked].why) || why}
            </Typography>
            <Typography component="p" variant="caption">
              {cite}
              {!right && ". This one comes back later."}
            </Typography>
          </Alert>
          <Button
            onClick={() => onNext(right)}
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
