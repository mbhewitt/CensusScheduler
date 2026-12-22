import { Box, Button, Card, CardContent, Stack, Typography } from "@mui/material";
import dayjs from "dayjs";
import Link from "next/link";
import { useState } from "react";
import useSWR from "swr";

import type { IResShiftRowItem } from "@/components/types/shifts";
import { useIsOnPlaya } from "@/hooks/useIsOnPlaya";
import { useNow } from "@/hooks/useNow";
import { fetcherGet } from "@/utils/fetcher";
import { formatDateName, formatTime } from "@/utils/formatDateTime";

const PREVIEW = 4;

// #633 "More like this": the other upcoming times of this shift type, from the
// same list (and so the same release and exclusion rules) as the Shifts page.
export const MoreLikeThis = ({
  timeId,
  typeName,
}: {
  timeId: number;
  typeName: string;
}) => {
  const isOnPlaya = useIsOnPlaya();
  const now = useNow();
  const [isAll, setIsAll] = useState(false);
  // tablets list playa shifts only, the web app meetings too (#768)
  const { data } = useSWR<IResShiftRowItem[]>(
    isOnPlaya === undefined
      ? null
      : isOnPlaya
        ? "/api/shifts"
        : "/api/shifts?filter=all",
    fetcherGet
  );
  const list = (Array.isArray(data) ? data : []).filter(
    (shift) =>
      shift.type === typeName &&
      shift.id !== timeId &&
      !shift.canceled &&
      !dayjs(shift.date).isBefore(now, "day")
  );
  if (list.length === 0) return null;

  return (
    <Box component="section" sx={{ mt: 3 }}>
      <Typography component="h2" variant="h4" sx={{ mb: 2 }}>
        More like this
      </Typography>
      <Stack spacing={1}>
        {(isAll ? list : list.slice(0, PREVIEW)).map((shift) => {
          const open = shift.slotsTotal - shift.slotsFilled;
          return (
            <Card
              component={Link}
              href={`/shifts/${shift.id}/volunteers`}
              key={shift.id}
              sx={{ color: "inherit", display: "block", textDecoration: "none" }}
              variant="outlined"
            >
              <CardContent sx={{ "&:last-child": { pb: 1.5 }, py: 1.5 }}>
                <Typography sx={{ fontWeight: 700 }}>
                  {formatDateName(shift.date, shift.dateName)}
                </Typography>
                <Typography color="text.secondary" variant="body2">
                  {formatTime(shift.startTime, shift.endTime)} ·{" "}
                  {open > 0 ? `${open} open` : "Full"}
                </Typography>
              </CardContent>
            </Card>
          );
        })}
      </Stack>
      {list.length > PREVIEW && (
        <Button onClick={() => setIsAll(!isAll)} sx={{ mt: 1 }}>
          {isAll ? "Show fewer" : `Show all ${list.length}`}
        </Button>
      )}
    </Box>
  );
};
