"use client";

import { Chat as ChatIcon } from "@mui/icons-material";
import { Container, IconButton, Typography } from "@mui/material";
import dayjs from "dayjs";
import Link from "next/link";
import { useContext, useState } from "react";
import useSWR from "swr";

import { ShiftVolunteersDialogReview } from "@/app/shifts/[timeId]/volunteers/ShiftVolunteersDialogReview";
import { DataTable } from "@/components/general/DataTable";
import { ErrorPage } from "@/components/general/ErrorPage";
import { Loading } from "@/components/general/Loading";
import { Hero } from "@/components/layout/Hero";
import type { IResReviewItem, IResReviews } from "@/components/types/reviews";
import { legendList } from "@/constants";
import { DeveloperModeContext } from "@/state/developer-mode/context";
import { SessionContext } from "@/state/session/context";
import { checkIsAdmin } from "@/utils/checkIsRoleExist";
import { fetcherGet } from "@/utils/fetcher";

const SHIFT = 2;
const WHEN = 5;

// #229: reviews across shifts. From a shift (?timeId=) it starts on that shift
// type's past signups of the people on it.
export const Reviews = ({ timeId }: { timeId?: number }) => {
  const {
    developerModeState: { accountType },
  } = useContext(DeveloperModeContext);
  const {
    sessionState: {
      user: { roleList },
    },
  } = useContext(SessionContext);
  const { data, error, mutate } = useSWR<IResReviews>(
    timeId ? `/api/reviews?timeId=${timeId}` : "/api/reviews",
    fetcherGet
  );
  const [current, setCurrent] = useState<IResReviewItem | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  // the table forgets its filters when the data changes unless we hold them
  const [filterList, setFilterList] = useState<string[][] | null>(null);

  if (error) return <ErrorPage />;
  if (!data) return <Loading />;

  const isAdmin = checkIsAdmin(accountType, roleList);
  const preset = (index: number) => {
    if (!data.typeName) return [];
    if (index === SHIFT) return [data.typeName];
    return index === WHEN ? ["Past"] : [];
  };
  const sortOnly = { filter: false, sort: true };
  const filterSort = { filter: true, sort: true };
  const plain = { filter: false, sort: false };
  const columns = [
    { name: "Playa name", options: sortOnly },
    { name: "World name", options: sortOnly },
    { name: "Shift", options: filterSort },
    { name: "Start", options: sortOnly },
    { name: "Position", options: filterSort },
    { name: "When", options: filterSort },
    { name: "Checked in", options: { filter: false } },
    { name: "Rating", options: sortOnly },
    { name: "Notes", options: plain },
    { name: "Written by", options: plain },
    { name: "Review", options: { ...plain, searchable: false } },
    { name: "Open", options: { ...plain, searchable: false } },
  ].map((column, index) => ({
    ...column,
    options: {
      ...column.options,
      filterList: filterList?.[index] ?? preset(index),
    },
  }));

  const rows = data.reviews.map((r) => [
    r.playaName,
    r.worldName,
    r.typeName,
    dayjs(r.startTime).format("YYYY-MM-DD HH:mm"),
    r.positionName,
    r.isPast ? "Past" : "Upcoming",
    r.isCheckedIn ? "Yes" : "No",
    r.rating ? legendList[5 - r.rating] : "",
    r.notes,
    r.written
      ? `${r.written.by}, ${r.written.at}`
      : r.rating || r.notes
        ? "Not recorded"
        : "",
    r.canReview ? (
      <IconButton
        aria-label="Review"
        key="review"
        onClick={() => {
          setCurrent(r);
          setIsDialogOpen(true);
        }}
        sx={{ height: 44, width: 44 }}
      >
        <ChatIcon color={r.rating ? "primary" : "disabled"} />
      </IconButton>
    ) : (
      ""
    ),
    <span key="open">
      <Link href={`/shifts/${r.shiftTimesId}/volunteers`}>Shift</Link>
      {isAdmin && (
        <>
          {" · "}
          <Link href={`/volunteers/${r.shiftboardId}/info`}>Account</Link>
        </>
      )}
    </span>,
  ]);

  return (
    <>
      <Hero
        imageStyles={{
          backgroundImage: "url(/banners/databeast-volunteers-waving.jpg)",
          backgroundSize: "cover",
        }}
        text="Reviews"
      />
      <Container component="main" maxWidth="xl">
        <Typography color="text.secondary" sx={{ mb: 2 }} variant="body2">
          Only shift leads and coordinators can read these. Your own reviews are
          never shown to you.
        </Typography>
        <DataTable
          columnList={columns}
          dataTable={rows}
          optionListCustom={{
            onFilterChange: (_, list) => setFilterList(list),
          }}
        />
      </Container>
      {current && (
        <ShiftVolunteersDialogReview
          handleDialogClose={() => {
            setIsDialogOpen(false);
            mutate();
          }}
          isDialogOpen={isDialogOpen}
          pastReviews={[]}
          shift={{
            positionName: current.positionName,
            timeId: current.shiftTimesId,
            timePositionId: current.timePositionId,
          }}
          volunteer={current}
          written={current.written}
        />
      )}
    </>
  );
};
