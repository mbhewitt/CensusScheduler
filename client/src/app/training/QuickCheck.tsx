"use client";

import { CheckCircle as CheckCircleIcon } from "@mui/icons-material";
import { Alert, Box, Button, Stack, Typography } from "@mui/material";
import { useId, useState } from "react";

import type { Missed, TrainingCheck } from "@/lib/trainingChecks";

// owner = "<course>:<shiftboardId>"
const key = (owner: string) => `census-training-missed:${owner}`;

export const loadMissed = (owner: string): Missed[] => {
  try {
    return JSON.parse(sessionStorage.getItem(key(owner)) ?? "[]");
  } catch {
    return []; // private mode etc.
  }
};
export const recordCheck = (
  owner: string,
  id: number,
  correct: boolean,
  at: number
) => {
  const rest = loadMissed(owner).filter((m) => m.id !== id);
  try {
    sessionStorage.setItem(
      key(owner),
      JSON.stringify(correct ? rest : [...rest, { at, id }])
    );
  } catch {
    // as above: the question just won't come back
  }
};

interface ICheckResult {
  answer: null | number;
  correct: boolean;
  why: null | string;
}

// One question, answered once per showing, with the answer and the reason
// right away. Nothing here blocks or scores: a miss comes back later.
export const CheckQuestion = ({
  canRetry = false,
  course,
  from,
  onResult,
  question,
}: {
  canRetry?: boolean; // no later page to bring it back on
  course: string;
  from?: string; // where it was first asked, shown when it comes back
  onResult: (correct: boolean | null) => void; // null = couldn't check
  question: TrainingCheck;
}) => {
  const [picked, setPicked] = useState<null | number>(null);
  const [result, setResult] = useState<ICheckResult | null>(null);
  const [failed, setFailed] = useState(false);
  const labelId = useId();

  const answer = async (choiceId: number) => {
    if (picked !== null) return;
    setPicked(choiceId);
    setFailed(false);
    try {
      const res = await fetch("/api/training/quiz", {
        body: JSON.stringify({ choiceId, course, questionId: question.id }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });
      if (!res.ok) throw new Error();
      const checked: ICheckResult = await res.json();
      setResult(checked);
      onResult(checked.correct);
    } catch {
      setPicked(null);
      setFailed(true);
      onResult(null);
    }
  };
  const right = question.choices.find((c) => c.id === result?.answer);

  return (
    <Box data-check={question.id} sx={{ mt: 2 }}>
      {from && (
        <Typography color="text.secondary" variant="caption">
          From: {from}
        </Typography>
      )}
      <Typography id={labelId} sx={{ fontWeight: 600, mb: 1 }}>
        {question.text}
      </Typography>
      {question.image && (
        <Box
          alt="Picture for this question"
          component="img"
          src={question.image}
          sx={{
            display: "block",
            height: "auto",
            maxWidth: 560,
            mb: 1,
            width: "100%",
          }}
        />
      )}
      <Stack aria-labelledby={labelId} role="group" spacing={1}>
        {question.choices.map((choice) => (
          <Button
            // stays focusable once answered, so keyboard users keep their place
            aria-disabled={picked !== null}
            aria-pressed={picked === choice.id}
            endIcon={
              result?.answer === choice.id ? (
                <CheckCircleIcon titleAccess="Correct answer" />
              ) : undefined
            }
            key={choice.id}
            onClick={() => answer(choice.id)}
            sx={{ justifyContent: "flex-start", textTransform: "none" }}
            variant={picked === choice.id ? "contained" : "outlined"}
          >
            {choice.text}
          </Button>
        ))}
      </Stack>
      <Box role="status">
        {result && (
          <Alert
            role="presentation"
            severity={result.correct ? "success" : "info"}
            sx={{ mt: 1 }}
          >
            {result.correct
              ? "Right."
              : `Not quite. The answer is: ${right?.text ?? "not recorded"}`}
            {result.why && <Box sx={{ mt: 0.5 }}>{result.why}</Box>}
            {!result.correct && !canRetry && (
              <Box sx={{ mt: 0.5 }}>You&apos;ll see this one again later.</Box>
            )}
          </Alert>
        )}
        {failed && (
          <Typography color="error" sx={{ mt: 1 }}>
            Couldn&apos;t check that one. Try again, or carry on.
          </Typography>
        )}
      </Box>
      {result && !result.correct && canRetry && (
        <Button
          onClick={() => {
            setPicked(null);
            setResult(null);
          }}
          size="small"
        >
          Try it again
        </Button>
      )}
    </Box>
  );
};
