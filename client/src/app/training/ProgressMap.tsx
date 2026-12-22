"use client";

import {
  Box,
  Button,
  Card,
  CardContent,
  LinearProgress,
  Typography,
} from "@mui/material";
import NextLink from "next/link";

import { minutesLeft, type TrainingPage } from "@/lib/trainingPages";

type Row = Pick<TrainingPage, "id" | "minutes" | "title">;

// Where am I, how long is left, and one button to carry on.
export const ProgressMap = ({
  completed,
  course,
  done,
  pages,
}: {
  completed: boolean;
  course: string;
  done: Set<number>;
  pages: Row[];
}) => {
  const count = pages.filter((p) => done.has(p.id)).length;
  const next = pages.find((p) => !done.has(p.id));
  const summary = completed
    ? "You've completed this course. Every page is open."
    : next
      ? `${count} of ${pages.length} pages done${minutesLeft(pages, done)}`
      : `All ${pages.length} pages done.`;

  return (
    <Card sx={{ mb: 2 }}>
      <CardContent>
        <Typography component="h2" sx={{ fontWeight: 700 }}>
          Your progress
        </Typography>
        <Typography sx={{ mb: 1 }}>{summary}</Typography>
        {!completed && (
          <Box sx={{ mb: next ? 2 : 0 }}>
            <LinearProgress
              aria-label="Course progress"
              aria-valuetext={summary}
              sx={{ borderRadius: 1, height: 10 }}
              value={(count / pages.length) * 100}
              variant="determinate"
            />
          </Box>
        )}
        {!completed && next && (
          <Button
            component={NextLink}
            href={`/training/${course}/${next.id}`}
            sx={{ textTransform: "none" }}
            variant="contained"
          >
            {count ? "Resume" : "Start"}: {next.title}
          </Button>
        )}
      </CardContent>
    </Card>
  );
};
