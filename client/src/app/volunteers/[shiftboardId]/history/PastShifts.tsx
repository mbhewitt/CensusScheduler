"use client";

import { Box, Container, Typography } from "@mui/material";
import Link from "next/link";
import useSWR from "swr";

import { BreadcrumbsNav } from "@/components/general/BreadcrumbsNav";
import { DataTable } from "@/components/general/DataTable";
import { ErrorPage } from "@/components/general/ErrorPage";
import { Loading } from "@/components/general/Loading";
import { Hero } from "@/components/layout/Hero";
import type { IResPastShiftList } from "@/components/types/volunteers/history";
import { fetcherGet } from "@/utils/fetcher";
import { formatTime } from "@/utils/formatDateTime";

// [name, label, filterable]
const COLUMNS: [string, string, boolean][] = [
  ["Season", "Season", true],
  ["Date", "Date", false],
  ["Time", "Time", false],
  ["Shift", "Shift", true],
  ["Position", "Position", true],
  ["Department", "Department", true],
  ["Hours", "Hours", false],
  ["CSP", "Census Shift Points (CSP)", false],
  ["Attended", "Attended", true],
];

// #111: every past shift of one volunteer, with a CSV download.
export const PastShifts = ({ shiftboardId }: { shiftboardId: number }) => {
  const { data, error } = useSWR<IResPastShiftList>(
    `/api/volunteers/${shiftboardId}/history`,
    fetcherGet
  );

  if (error) return <ErrorPage />;
  if (!data) return <Loading />;

  const columnList = COLUMNS.map(([name, label, filter]) => ({
    name,
    label,
    options: { filter, sort: true },
  }));
  const dataTable = data.shiftList.map((shift) => [
    shift.burnYear,
    shift.date,
    formatTime(shift.startTime, shift.endTime),
    shift.shiftName,
    shift.position,
    shift.department,
    shift.hours,
    shift.csp,
    shift.canceled ? "Canceled" : shift.checkedIn ? "Yes" : "No",
  ]);
  const fileName = data.name.replace(/[^\p{L}\p{N}]+/gu, "-") || "volunteer";

  return (
    <>
      <Hero
        imageStyles={{
          backgroundImage: "url(/banners/man-at-night.jpg)",
          backgroundSize: "cover",
        }}
        text="Past shifts"
      />
      <Container component="main">
        <BreadcrumbsNav>
          <Link href={`/volunteers/${shiftboardId}/info`}>
            <Typography>{data.name || "Volunteer"}</Typography>
          </Link>
          <Typography>Past shifts</Typography>
        </BreadcrumbsNav>
        <Box component="section">
          <DataTable
            columnList={columnList}
            dataTable={dataTable}
            optionListCustom={{
              download: true,
              downloadOptions: {
                filename: `census-past-shifts-${fileName}.csv`,
                filterOptions: { useDisplayedRowsOnly: true },
              },
              textLabels: {
                body: { noMatch: "No past shifts to show" },
              },
            }}
          />
        </Box>
      </Container>
    </>
  );
};
