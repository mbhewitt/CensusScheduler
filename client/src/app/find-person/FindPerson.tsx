"use client";

import {
  Alert,
  Autocomplete,
  Card,
  CardContent,
  Chip,
  Container,
  createFilterOptions,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { useState } from "react";
import useSWR from "swr";

import { ErrorAlert } from "@/components/general/ErrorAlert";
import { Loading } from "@/components/general/Loading";
import { Hero } from "@/components/layout/Hero";
import type {
  IResVolunteerDefaultItem,
  IResVolunteerShiftItem,
} from "@/components/types/volunteers";
import { legendList } from "@/constants";
import { fetcherGet } from "@/utils/fetcher";
import { formatDateName, formatTime } from "@/utils/formatDateTime";

const label = ({ playaName, worldName }: IResVolunteerDefaultItem) =>
  worldName ? `${playaName} "${worldName}"` : playaName;
// several hundred people: render the first matches only
const filterOptions = createFilterOptions<IResVolunteerDefaultItem>({
  limit: 50,
});

// UX-21: a coordinator looks someone up. Reads only what "See reviews"
// (reviews:view) already opens: the name list every signed-in volunteer has,
// and GET /api/volunteers/[id]/shifts, which checks that right per person.
const PersonShifts = ({ shiftboardId }: { shiftboardId: number }) => {
  const { data, error } = useSWR<IResVolunteerShiftItem[]>(
    `/api/volunteers/${shiftboardId}/shifts`,
    fetcherGet
  );
  if (error) return <Alert severity="error">{error.message}</Alert>;
  if (!data) return <Loading />;
  if (!data.length) return <Typography>No shifts yet.</Typography>;

  return (
    <Stack spacing={1}>
      <Typography component="h2" variant="h6">
        {data.length} {data.length === 1 ? "shift" : "shifts"}
      </Typography>
      {data.map(({ department, shift, volunteer }) => (
        <Card key={shift.timePositionId} variant="outlined">
          <CardContent>
            <Stack direction="row" flexWrap="wrap" spacing={1} useFlexGap>
              <Typography component="h3" sx={{ fontWeight: 600 }}>
                {shift.positionName}
              </Typography>
              {shift.canceled && <Chip label="Canceled" size="small" />}
              {volunteer.isCheckedIn && (
                <Chip color="success" label="Checked in" size="small" />
              )}
            </Stack>
            <Typography color="text.secondary">
              {formatDateName(shift.date, shift.dateName)},{" "}
              {formatTime(shift.startTime, shift.endTime)}
              {department.name ? ` · ${department.name}` : ""}
            </Typography>
            {(volunteer.rating || volunteer.notes) && (
              <Typography sx={{ mt: 1, overflowWrap: "anywhere" }}>
                <strong>Review:</strong>{" "}
                {[legendList[5 - (volunteer.rating ?? 0)], volunteer.notes]
                  .filter(Boolean)
                  .join(". ")}
              </Typography>
            )}
          </CardContent>
        </Card>
      ))}
    </Stack>
  );
};

export const FindPerson = () => {
  const { data, error } = useSWR<IResVolunteerDefaultItem[]>(
    "/api/volunteers/dropdown",
    fetcherGet
  );
  const [person, setPerson] = useState<IResVolunteerDefaultItem | null>(null);

  return (
    <>
      <Hero
        imageStyles={{
          backgroundImage: "url(/banners/temple-burn.jpg)",
          backgroundSize: "cover",
        }}
        text="Find a person"
      />
      <Container component="main" maxWidth="md" sx={{ pb: 4 }}>
        <Typography sx={{ mb: 2 }}>
          Search by playa name or default world name to see that person&apos;s
          shifts and reviews. Contact details are not shown here.
        </Typography>
        {error ? (
          <ErrorAlert />
        ) : (
          <Autocomplete
            filterOptions={filterOptions}
            getOptionKey={(o) => o.shiftboardId}
            getOptionLabel={label}
            isOptionEqualToValue={(a, b) => a.shiftboardId === b.shiftboardId}
            loading={!data}
            onChange={(_, value) => setPerson(value)}
            options={data ?? []}
            renderInput={(params) => <TextField {...params} label="Name" />}
            sx={{ mb: 3 }}
            value={person}
          />
        )}
        {person && <PersonShifts shiftboardId={person.shiftboardId} />}
      </Container>
    </>
  );
};
