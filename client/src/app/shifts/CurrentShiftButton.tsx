"use client";

import { WorkHistory as WorkHistoryIcon } from "@mui/icons-material";
import { Button } from "@mui/material";
import dayjs from "dayjs";
import Link from "next/link";
import { useContext } from "react";
import useSWR from "swr";

import type { IResVolunteerShiftItem } from "@/components/types/volunteers";
import { useNow } from "@/hooks/useNow";
import { SessionContext } from "@/state/session/context";
import { fetcherGet } from "@/utils/fetcher";

// #763: one tap to the shift you are on now, from an hour before it starts to
// three hours after it ends (close-out and the post-shift huddle)
export const CurrentShiftButton = () => {
  const {
    sessionState: {
      settings: { isAuthenticated },
      user: { shiftboardId },
    },
  } = useContext(SessionContext);
  const now = useNow();
  const { data } = useSWR<IResVolunteerShiftItem[]>(
    isAuthenticated ? `/api/volunteers/${shiftboardId}/shifts` : null,
    fetcherGet
  );
  const current = data?.find(
    ({ shift }) =>
      !shift.canceled &&
      now.isAfter(dayjs(shift.startTime).subtract(1, "hour")) &&
      now.isBefore(dayjs(shift.endTime).add(3, "hour"))
  );
  if (!current) return null;

  return (
    <Button
      component={Link}
      fullWidth
      href={`/shifts/${current.shift.timeId}/volunteers`}
      size="large"
      startIcon={<WorkHistoryIcon />}
      sx={{ mb: 2 }}
      variant="contained"
    >
      My current shift: {current.shift.positionName}
    </Button>
  );
};
