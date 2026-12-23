"use client";

import { Box, Card, CardContent, Typography } from "@mui/material";
import Link from "next/link";
import useSWR from "swr";

import type { INeededShift } from "@/lib/mostNeeded";
import { fetcherGet } from "@/utils/fetcher";
import { formatDateName, formatTime } from "@/utils/formatDateTime";

// #604: where one more person helps most. No change to anyone's points.
export const MostNeeded = () => {
  const { data } = useSWR<INeededShift[]>(
    "/api/shifts/most-needed",
    fetcherGet
  );
  // an extra, not the page: say nothing if it is empty or fails
  if (!data?.length) return null;

  return (
    <Card aria-label="Most needed right now" component="section" sx={{ my: 2 }}>
      <CardContent>
        <Typography component="h2" sx={{ mb: 1 }} variant="h6">
          Most needed right now
        </Typography>
        <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
          {data.map((s) => (
            <Typography component="li" key={s.id} sx={{ mb: 0.5 }}>
              <Link href={`/shifts/${s.id}/volunteers`}>{s.name}</Link>,{" "}
              {formatDateName(s.date)}, {formatTime(s.startTime, s.endTime)}:{" "}
              {s.filled} of {s.total} filled
            </Typography>
          ))}
        </Box>
      </CardContent>
    </Card>
  );
};
