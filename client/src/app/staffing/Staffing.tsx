"use client";

import { Download as DownloadIcon } from "@mui/icons-material";
import {
  Box,
  Button,
  Container,
  MenuItem,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import Link from "next/link";
import { useState } from "react";
import useSWR from "swr";

import { ErrorPage } from "@/components/general/ErrorPage";
import { Loading } from "@/components/general/Loading";
import { Hero } from "@/components/layout/Hero";
import type { IResStaffingShift } from "@/components/types/staffing";
import { fetcherGet } from "@/utils/fetcher";
import { formatDateName, formatTime } from "@/utils/formatDateTime";

// empty, partly filled, full
const shade = (filled: number, slots: number) =>
  filled >= slots
    ? "rgba(46,125,50,0.18)"
    : filled === 0
      ? "rgba(211,47,47,0.22)"
      : "rgba(237,108,2,0.22)";

// One grid per shift type: its times down, its positions across.
const Grid = ({ shifts }: { shifts: IResStaffingShift[] }) => {
  const columns = [
    ...new Set(shifts.flatMap((s) => s.positions.map((p) => p.name))),
  ];
  return (
    <Box component="section" sx={{ mb: 3 }}>
      <Typography component="h2" sx={{ mb: 1 }} variant="h6">
        {shifts[0].type}
      </Typography>
      <TableContainer component={Paper}>
        <Table aria-label={shifts[0].type} size="small" sx={{ width: "auto" }}>
          <TableHead>
            <TableRow>
              <TableCell>Day and time</TableCell>
              {columns.map((c) => (
                <TableCell align="center" key={c}>
                  {c}
                </TableCell>
              ))}
              <TableCell align="center">Total</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {shifts.map((s) => {
              const filled = s.positions.reduce((n, p) => n + p.filled, 0);
              const slots = s.positions.reduce((n, p) => n + p.slots, 0);
              return (
                <TableRow key={s.timeId}>
                  <TableCell
                    component="th"
                    scope="row"
                    sx={{
                      bgcolor: "background.paper",
                      left: 0,
                      position: "sticky",
                      whiteSpace: "nowrap",
                    }}
                  >
                    <Link href={`/shifts/${s.timeId}/volunteers`}>
                      {s.date ? formatDateName(s.date, s.dateName) : "No date"}
                      <br />
                      {formatTime(s.startTime, s.endTime)}
                    </Link>
                  </TableCell>
                  {columns.map((c) => {
                    const p = s.positions.find((x) => x.name === c);
                    return (
                      <TableCell
                        align="center"
                        key={c}
                        sx={{ bgcolor: p && shade(p.filled, p.slots) }}
                      >
                        {p ? `${p.filled}/${p.slots}` : "–"}
                      </TableCell>
                    );
                  })}
                  <TableCell
                    align="center"
                    sx={{ bgcolor: shade(filled, slots), fontWeight: "bold" }}
                  >
                    {filled}/{slots}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );
};

export const Staffing = () => {
  // state
  // ------------------------------------------------------------
  const [day, setDay] = useState("");

  // fetching
  // ------------------------------------------------------------
  const { data, error } = useSWR<IResStaffingShift[]>(
    "/api/staffing",
    fetcherGet
  );

  // logic
  // ------------------------------------------------------------
  if (error) return <ErrorPage />;
  if (!data) return <Loading />;

  const days = [...new Map(data.map((s) => [s.date, s.dateName]))]
    .filter(([date]) => date)
    .sort(([a], [b]) => a.localeCompare(b));
  const byType = new Map<string, IResStaffingShift[]>();
  for (const shift of data) {
    if (day && shift.date !== day) continue;
    byType.set(shift.type, [...(byType.get(shift.type) ?? []), shift]);
  }

  // render
  // ------------------------------------------------------------
  return (
    <>
      <Hero
        imageStyles={{
          backgroundImage: "url(/banners/desk-group.jpg)",
          backgroundSize: "cover",
        }}
        text="Staffing"
      />
      <Container component="main" sx={{ mb: 6 }}>
        <Typography sx={{ mb: 2 }}>
          Filled places out of total places, for each position of each shift.
          Canceled and off-playa shifts are left out.
        </Typography>
        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 2, mb: 3 }}>
          <TextField
            label="Day"
            onChange={(e) => setDay(e.target.value)}
            select
            size="small"
            slotProps={{
              inputLabel: { shrink: true },
              select: { displayEmpty: true },
            }}
            sx={{ minWidth: 220 }}
            value={day}
          >
            <MenuItem value="">All days</MenuItem>
            {days.map(([date, name]) => (
              <MenuItem key={date} value={date}>
                {formatDateName(date, name)}
              </MenuItem>
            ))}
          </TextField>
          <Button
            component="a"
            download
            href="/api/staffing?format=csv"
            startIcon={<DownloadIcon />}
            variant="outlined"
          >
            Download CSV
          </Button>
        </Box>
        {byType.size === 0 && <Typography>No shifts yet.</Typography>}
        {[...byType.values()].map((shifts) => (
          <Grid key={shifts[0].type} shifts={shifts} />
        ))}
      </Container>
    </>
  );
};
