"use client";

import {
  Box,
  Card,
  CardActionArea,
  CardContent,
  Stack,
  Typography,
} from "@mui/material";
import NextLink from "next/link";

import { PRACTICE_GAMES } from "@/lib/practiceGames";

// cards for the practice games: all of them, or one course's
export const PracticeGames = ({ course }: { course?: string }) => {
  const games = PRACTICE_GAMES.filter(
    (g) => !course || g.courses.includes(course)
  );
  if (!games.length) return null;
  return (
    <Box component="section" sx={{ mb: 3 }}>
      <Stack spacing={2}>
        {games.map((g) => (
          <Card key={g.href}>
            <CardActionArea component={NextLink} href={g.href}>
              <CardContent>
                <Typography component="h2" variant="h6">
                  {g.title}
                </Typography>
                <Typography color="text.secondary">
                  {g.blurb} Sign in to play: your progress saves, and finishing
                  is recorded on your account.
                </Typography>
              </CardContent>
            </CardActionArea>
          </Card>
        ))}
      </Stack>
    </Box>
  );
};
