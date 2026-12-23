"use client";

import { Alert, AlertTitle, Box, Button, Paper, Stack, Typography } from "@mui/material";
import { useId, useState } from "react";

import type { IScenario } from "@/utils/trainingHtml";

// A short "what would you do?": pick, see what happens, and why the best one is
// best. Any choice can be tried; nothing is scored or recorded.
export const Scenario = ({ choices, situation, why }: IScenario) => {
  const [picked, setPicked] = useState<null | number>(null);
  const titleId = useId();
  const situationId = useId();
  const chosen = picked === null ? null : choices[picked];
  const best = choices.find((c) => c.best);

  return (
    <Paper
      aria-labelledby={`${titleId} ${situationId}`}
      component="section"
      data-scenario
      sx={{ my: 2, p: 2 }}
      variant="outlined"
    >
      <Typography id={titleId} sx={{ fontWeight: 700 }}>
        What would you do?
      </Typography>
      <Typography id={situationId} sx={{ mb: 1.5 }}>
        {situation}
      </Typography>
      <Stack aria-label="Choices" role="group" spacing={1}>
        {choices.map((choice, i) => (
          <Button
            aria-pressed={picked === i}
            key={i}
            onClick={() => setPicked(i)}
            sx={{
              justifyContent: "flex-start",
              textAlign: "left",
              textTransform: "none",
            }}
            variant={picked === i ? "contained" : "outlined"}
          >
            {choice.text}
          </Button>
        ))}
      </Stack>
      <Box role="status">
        {chosen && (
          <Alert
            role="presentation"
            severity={chosen.best ? "success" : "info"}
            sx={{ mt: 1.5 }}
          >
            <AlertTitle>
              {chosen.best
                ? "That's the best choice"
                : "There's a better choice"}
            </AlertTitle>
            <Box>
              <strong>What happens:</strong> {chosen.outcome}
            </Box>
            <Box sx={{ mt: 1 }}>
              <strong>
                {chosen.best ? "Why it's best:" : `Best: ${best?.text}`}
              </strong>{" "}
              {why}
            </Box>
          </Alert>
        )}
      </Box>
    </Paper>
  );
};
