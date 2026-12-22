"use client";

import { Alert, Box, Container, Stack, Typography } from "@mui/material";
import dayjs from "dayjs";
import Link from "next/link";
import useSWR from "swr";

import { DataTable } from "@/components/general/DataTable";
import { ErrorPage } from "@/components/general/ErrorPage";
import { Loading } from "@/components/general/Loading";
import { WrittenBy } from "@/components/general/WrittenBy";
import { Hero } from "@/components/layout/Hero";
import type { IResNote } from "@/components/types/notes";
import { fetcherGet } from "@/utils/fetcher";

const FOR: Record<string, string> = {
  coordinators: "Coordinators",
  next_shift: "Next shift lead",
};

// #744: every shift's notes, to read after the fact. Filter by shift, date or
// author with the filter button; search covers the note text.
export const ShiftNotesReview = () => {
  const { data, error } = useSWR<IResNote[]>("/api/notes", fetcherGet);
  if (error) return <ErrorPage />;
  if (!data) return <Loading />;

  const filterable = { filter: true, sort: true };
  const columns = [
    { name: "Date", options: filterable },
    { name: "Shift", options: filterable },
    { name: "Note", options: { filter: false, sort: false } },
    { name: "For", options: filterable },
    { name: "Written by", options: filterable },
    { name: "Written", options: { filter: false, sort: false } },
    { name: "Open", options: { filter: false, sort: false } },
  ];
  const rows = data.map((n) => [
    dayjs(n.startTime).format("YYYY-MM-DD ddd"),
    n.typeName,
    n.note,
    FOR[n.kind] ?? "",
    n.written?.by ?? "Not recorded",
    n.written?.at ?? "",
    <Link href={`/shifts/${n.shiftTimesId}/volunteers`} key={n.id}>
      Shift
    </Link>,
  ]);

  // #767: what a lead asked coordinators to see
  const flagged = data.filter((n) => n.kind === "coordinators");

  return (
    <>
      <Hero
        imageStyles={{
          backgroundImage: "url(/banners/databeast-volunteers-waving.jpg)",
          backgroundSize: "cover",
        }}
        text="Shift notes"
      />
      <Container component="main">
        <Typography color="text.secondary" sx={{ mb: 2 }} variant="body2">
          Only shift leads and coordinators can read these.
        </Typography>
        {flagged.length > 0 && (
          <Box component="section" sx={{ mb: 3 }}>
            <Typography component="h2" sx={{ mb: 1 }} variant="h5">
              For coordinators ({flagged.length})
            </Typography>
            <Stack spacing={1.5}>
              {flagged.map((n) => (
                <Alert icon={false} key={n.id} severity="info">
                  <Typography sx={{ whiteSpace: "pre-wrap" }}>
                    {n.note}
                  </Typography>
                  <Link href={`/shifts/${n.shiftTimesId}/volunteers`}>
                    {n.typeName},{" "}
                    {dayjs(n.startTime).format("ddd MMM D, HH:mm")}
                  </Link>
                  <WrittenBy written={n.written} />
                </Alert>
              ))}
            </Stack>
          </Box>
        )}
        <DataTable
          columnList={columns}
          dataTable={rows}
          optionListCustom={{ filterType: "multiselect" }}
        />
      </Container>
    </>
  );
};
