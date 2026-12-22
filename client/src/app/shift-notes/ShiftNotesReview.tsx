"use client";

import { Container, Typography } from "@mui/material";
import dayjs from "dayjs";
import Link from "next/link";
import useSWR from "swr";

import { DataTable } from "@/components/general/DataTable";
import { ErrorPage } from "@/components/general/ErrorPage";
import { Loading } from "@/components/general/Loading";
import { Hero } from "@/components/layout/Hero";
import type { IResNote } from "@/components/types/notes";
import { fetcherGet } from "@/utils/fetcher";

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
    { name: "For the next lead", options: filterable },
    { name: "Written by", options: filterable },
    { name: "Written", options: { filter: false, sort: false } },
    { name: "Open", options: { filter: false, sort: false } },
  ];
  const rows = data.map((n) => [
    dayjs(n.startTime).format("YYYY-MM-DD ddd"),
    n.typeName,
    n.note,
    n.kind === "next_shift" ? "Yes" : "No",
    n.written?.by ?? "Not recorded",
    n.written?.at ?? "",
    <Link href={`/shifts/${n.shiftTimesId}/volunteers`} key={n.id}>
      Shift
    </Link>,
  ]);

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
        <DataTable
          columnList={columns}
          dataTable={rows}
          optionListCustom={{ filterType: "multiselect" }}
        />
      </Container>
    </>
  );
};
