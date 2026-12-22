"use client";

import { Box, Typography } from "@mui/material";

import { PracticeShell } from "@/app/training/games/PracticeShell";
import { TapInOrder } from "@/app/training/games/TapInOrder";
import { ROUNDS } from "@/lib/shiftTimeline";

const intro = (
  <>
    <Typography component="h2" sx={{ mb: 1 }} variant="h6">
      A sampling shift, start to finish
    </Typography>
    <Typography>
      A shift lasts about four hours, counting the travel to and from Census Lab,
      the sampling and a meal at the staff commissary.
    </Typography>
    <Box component="p">
      In each round, tap the steps in the order they happen. A wrong tap tells
      you right away, and that round comes back.
    </Box>
  </>
);

export const ShiftTimeline = () => (
  <PracticeShell
    doneTitle="You know how a shift runs"
    intro={intro}
    items={ROUNDS}
    module="shift-timeline"
    title="Shift timeline practice"
  >
    {(round, onNext) => (
      <TapInOrder
        ask={round.ask}
        cite={round.cite}
        hint={round.stage === "Guided" ? round.hint : undefined}
        onNext={onNext}
        steps={round.steps}
      />
    )}
  </PracticeShell>
);
