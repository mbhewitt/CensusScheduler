"use client";

import { Box, Button, Typography } from "@mui/material";
import { useState } from "react";

import { CheckQuestion } from "@/app/training/QuickCheck";
import type { IResRefresher } from "@/lib/trainingRefresher";

// The checklist item's content: one question at a time across the courses the
// volunteer has finished, then record that it happened.
export const Refresher = ({
  data,
  onDone,
}: {
  data: IResRefresher;
  onDone: () => void;
}) => {
  const [index, setIndex] = useState(-1); // -1 = not started
  const [answered, setAnswered] = useState(false);
  const [failed, setFailed] = useState(false);
  const { doneOn, questions } = data;

  if (!questions.length) {
    return (
      <Typography>
        You did the refresher on {doneOn}. It comes back before the next event,
        or a few weeks after you finish another course.
      </Typography>
    );
  }
  const question = questions[index];
  const last = index === questions.length - 1;

  const finish = async () => {
    setFailed(false);
    const res = await fetch("/api/training/refresher", {
      method: "POST",
    }).catch(() => null);
    // 409: already recorded (another tab), which is just as good
    if (res && (res.ok || res.status === 409)) onDone();
    else setFailed(true);
  };

  if (!question) {
    return (
      <Box>
        <Typography sx={{ mb: 1 }}>
          About two minutes: {questions.length} questions from the courses
          you&apos;ve finished, so it stays fresh. There is no score; it is only
          recorded that you did it.
        </Typography>
        <Button onClick={() => setIndex(0)} variant="contained">
          Start the refresher
        </Button>
      </Box>
    );
  }
  return (
    <Box>
      <Typography color="text.secondary" variant="body2">
        Question {index + 1} of {questions.length}, from {question.courseTitle}
      </Typography>
      <CheckQuestion
        canRetry
        course={question.course}
        key={`${question.course}:${question.id}`}
        onResult={() => setAnswered(true)}
        question={{ ...question, after: 0 }}
      />
      {answered && (
        <Button
          onClick={() => {
            if (last) return void finish();
            setAnswered(false);
            setIndex(index + 1);
          }}
          sx={{ mt: 2 }}
          variant="contained"
        >
          {last ? "Finish" : "Next question"}
        </Button>
      )}
      {failed && (
        <Typography color="error" role="alert" sx={{ mt: 1 }}>
          Couldn&apos;t record it. Try Finish again.
        </Typography>
      )}
    </Box>
  );
};
