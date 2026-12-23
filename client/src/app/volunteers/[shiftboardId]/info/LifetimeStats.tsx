import {
  Box,
  Button,
  Card,
  CardContent,
  Stack,
  Typography,
} from "@mui/material";
import Link from "next/link";
import useSWR from "swr";

import { fetcherGet } from "@/utils/fetcher";

interface IStats {
  dataEntry: number;
  firstYear: number | null;
  outreach: number;
  past: number;
  sampling: number;
  setupStrike: number;
  shifts: number;
  years: number;
}

// "Your Census so far" sidebar card (#839, Mew roadmap item 1). Hidden until
// there's a past shift, and when the stats can't load (e.g. offline). The
// numbers show once a shift is completed; the list of past shifts (#111) also
// covers missed and canceled ones.
export const LifetimeStats = ({ shiftboardId }: { shiftboardId: number }) => {
  const { data } = useSWR<IStats>(
    `/api/volunteers/${shiftboardId}/stats`,
    fetcherGet
  );
  if (!data?.past) return null;

  const rows: [string, number | string][] = data.firstYear
    ? [
        ["First year with Census", data.firstYear],
        ["Years with Census", data.years],
        ["Shifts completed", data.shifts],
        ["Sampling shifts", data.sampling],
        ["Outreach shifts", data.outreach],
        ["Data entry shifts", data.dataEntry],
        ["Setup / strike shifts", data.setupStrike],
      ]
    : [];
  return (
    <Card sx={{ mb: 2 }}>
      <CardContent>
        <Typography
          component="h2"
          variant="overline"
          sx={{ color: "text.secondary", fontWeight: 700, lineHeight: 1.4 }}
        >
          Your Census so far
        </Typography>
        <Stack spacing={0.5} sx={{ mt: 1 }}>
          {rows.map(([label, value]) => (
            <Box
              key={label}
              sx={{ display: "flex", justifyContent: "space-between" }}
            >
              <Typography variant="body2">{label}</Typography>
              <Typography sx={{ fontWeight: 700 }} variant="body2">
                {value}
              </Typography>
            </Box>
          ))}
        </Stack>
        <Button
          component={Link}
          href={`/volunteers/${shiftboardId}/history`}
          sx={{ mt: 1 }}
          variant="outlined"
        >
          Past shifts
        </Button>
      </CardContent>
    </Card>
  );
};
