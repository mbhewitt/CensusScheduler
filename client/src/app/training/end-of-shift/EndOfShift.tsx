"use client";

import {
  Alert,
  AlertTitle,
  Box,
  Button,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { useState } from "react";

import { PickOne } from "@/app/training/games/PickOne";
import { PracticeShell } from "@/app/training/games/PracticeShell";
import { TapInOrder } from "@/app/training/games/TapInOrder";
import { Clicker } from "@/app/training/sampling-game/art";
import { type Task, TASKS } from "@/lib/endOfShift";

// read the number off the clicker and give it to the Shift Lead
const Report = ({
  onNext,
  task,
}: {
  onNext: (right: boolean) => void;
  task: Extract<Task, { kind: "report" }>;
}) => {
  const [value, setValue] = useState("");
  const [right, setRight] = useState<boolean | null>(null);

  return (
    <>
      <Typography component="h2" id="report-ask" sx={{ mb: 2 }} variant="h6">
        {task.ask}
      </Typography>
      <Stack alignItems="center" spacing={2}>
        <Clicker count={task.clicker} />
        <Stack
          component="form"
          direction="row"
          onSubmit={(e: React.FormEvent) => {
            e.preventDefault();
            if (right === null && value) {
              setRight(Number(value) === task.clicker);
            }
          }}
          spacing={1}
        >
          <TextField
            autoFocus
            label="Number you report"
            onChange={(e) => setValue(e.target.value.replace(/\D/g, ""))}
            slotProps={{
              htmlInput: {
                "aria-describedby": "report-ask",
                inputMode: "numeric",
                maxLength: 4,
              },
              input: { readOnly: right !== null },
            }}
            value={value}
          />
          <Button disabled={!value} type="submit" variant="contained">
            Report
          </Button>
        </Stack>
      </Stack>
      {right !== null && (
        <Box sx={{ mt: 2 }}>
          <Alert role="status" severity={right ? "success" : "error"}>
            <AlertTitle>
              {right ? "Recorded" : "That isn't what your clicker reads"}
            </AlertTitle>
            <Typography sx={{ mb: 1 }} variant="body2">
              {task.why}
            </Typography>
            <Typography component="p" variant="caption">
              {task.cite}
              {!right && ". This one comes back later."}
            </Typography>
          </Alert>
          <Button
            autoFocus
            onClick={() => onNext(right)}
            sx={{ mt: 2 }}
            variant="contained"
          >
            Next
          </Button>
        </Box>
      )}
    </>
  );
};

const intro = (
  <>
    <Typography component="h2" sx={{ mb: 1 }} variant="h6">
      The end of a Gate shift
    </Typography>
    <Typography>
      A Shift Lead tells your team the shift is about to end. Then:
    </Typography>
    <Box component="ol">
      <li>Keep the count on your clicker.</li>
      <li>Finish the tops of your forms and go to the Data Beast.</li>
      <li>
        Forms from the same vehicle are folded in half together. Put them in
        order by clicker number.
      </li>
      <li>
        Report your final clicker number, and hand in every survey, material and
        your clicker.
      </li>
    </Box>
  </>
);

export const EndOfShift = () => (
  <PracticeShell
    doneTitle="Forms bagged, clicker handed off"
    intro={intro}
    items={TASKS}
    module="end-of-shift"
    title="End of shift practice"
  >
    {(task, onNext) => {
      const hint = task.stage === "Guided" ? task.hint : undefined;
      if (task.kind === "report") {
        return <Report onNext={onNext} task={task} />;
      }
      if (task.kind === "order") {
        return (
          <TapInOrder
            ask={task.ask}
            cite={task.cite}
            hint={hint}
            onNext={onNext}
            steps={task.steps}
          />
        );
      }
      return (
        <PickOne
          ask={task.ask}
          choices={task.choices}
          cite={task.cite}
          hint={hint}
          onNext={onNext}
          why={task.why}
        />
      );
    }}
  </PracticeShell>
);
