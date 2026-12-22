"use client";

import { Download as DownloadIcon } from "@mui/icons-material";
import {
  Box,
  Button,
  Container,
  FormControlLabel,
  MenuItem,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import dayjs from "dayjs";
import NextLink from "next/link";
import { type ReactNode, useState } from "react";
import useSWR from "swr";

import { Hero } from "@/components/layout/Hero";
import { fetcherGet } from "@/utils/fetcher";
import { formatTime } from "@/utils/formatDateTime";

interface IProgress {
  completed: {
    name: string;
    recorded: string;
    shiftboardId: number;
    trainingId: number;
  }[];
  courses: { name: string; trainingId: number }[];
  missing: {
    course: string;
    date: null | string;
    end: string;
    name: string;
    position: string;
    shift: string;
    shiftboardId: number;
    start: string;
    timeId: number;
    trainingId: number;
  }[];
}

const DataRows = ({
  head,
  label,
  rows,
}: {
  head: string[];
  label: string;
  rows: { cells: ReactNode[]; key: string }[];
}) => (
  <TableContainer sx={{ mb: 2 }}>
    <Table aria-label={label} size="small">
      <TableHead>
        <TableRow>
          {head.map((h) => (
            <TableCell key={h}>{h}</TableCell>
          ))}
        </TableRow>
      </TableHead>
      <TableBody>
        {rows.map((r) => (
          <TableRow key={r.key}>
            {r.cells.map((c, i) => (
              <TableCell key={head[i]}>{c}</TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  </TableContainer>
);

const Download = ({
  course,
  list,
  past,
}: {
  course: number;
  list: string;
  past?: boolean;
}) => (
  <Button
    href={`/api/training/progress?csv=${list}${course ? `&course=${course}` : ""}${past ? "&past=1" : ""}`}
    startIcon={<DownloadIcon />}
    variant="outlined"
  >
    Download CSV
  </Button>
);

// P35: for training leads and coordinators (training:progress)
export const TrainingProgress = () => {
  const [course, setCourse] = useState(0); // 0 = every course
  const [past, setPast] = useState(false);
  const { data, error } = useSWR<IProgress>(
    `/api/training/progress${past ? "?past=1" : ""}`,
    fetcherGet,
    { keepPreviousData: true }
  );
  const year = dayjs().format("YYYY");
  const chosen = (r: { trainingId: number }) =>
    !course || r.trainingId === course;
  const missing = data?.missing.filter(chosen) ?? [];
  const completed = course ? (data?.completed.filter(chosen) ?? []) : [];

  return (
    <>
      <Hero
        imageStyles={{
          backgroundImage: "url(/banners/desk-group.jpg)",
          backgroundSize: "cover",
        }}
        text="Training progress"
      />
      <Container component="main" sx={{ pb: 4 }}>
        {error && (
          <Typography color="error">Couldn&apos;t load. Try again.</Typography>
        )}
        {data && (
          <>
            <DataRows
              head={["Course", "Completed", `Recorded in ${year}`]}
              label="Courses"
              rows={data.courses.map((c) => {
                const have = data.completed.filter(
                  (r) => r.trainingId === c.trainingId
                );
                return {
                  cells: [
                    c.name,
                    have.length,
                    have.filter((r) => r.recorded.startsWith(year)).length,
                  ],
                  key: String(c.trainingId),
                };
              })}
            />
            <TextField
              fullWidth
              label="Course"
              onChange={(e) => setCourse(Number(e.target.value))}
              select
              size="small"
              sx={{ maxWidth: 480, mb: 3 }}
              value={course}
            >
              <MenuItem value={0}>Every course</MenuItem>
              {data.courses.map((c) => (
                <MenuItem key={c.trainingId} value={c.trainingId}>
                  {c.name}
                </MenuItem>
              ))}
            </TextField>

            <Box component="section" sx={{ mb: 4 }}>
              <Typography component="h2" sx={{ mb: 1 }} variant="h6">
                Signed up without the course
              </Typography>
              <Stack
                alignItems="center"
                direction="row"
                flexWrap="wrap"
                gap={2}
                sx={{ mb: 1 }}
              >
                <FormControlLabel
                  control={
                    <Switch
                      checked={past}
                      onChange={(e) => setPast(e.target.checked)}
                    />
                  }
                  label="Include past shifts"
                />
                <Download course={course} list="missing" past={past} />
              </Stack>
              {missing.length ? (
                <DataRows
                  head={["Shift date", "Name", "Course", "Shift", "Position"]}
                  label="Signed up without the course"
                  rows={missing.map((r) => ({
                    cells: [
                      <Box key="date" sx={{ whiteSpace: "nowrap" }}>
                        {r.date ? dayjs(r.date).format("ddd, MMM D") : ""}
                        <br />
                        {formatTime(r.start, r.end)}
                      </Box>,
                      r.name,
                      r.course,
                      <NextLink
                        href={`/shifts/${r.timeId}/volunteers`}
                        key="shift"
                      >
                        {r.shift}
                      </NextLink>,
                      r.position,
                    ],
                    key: `${r.timeId}-${r.shiftboardId}-${r.trainingId}-${r.position}`,
                  }))}
                />
              ) : (
                <Typography>
                  Nobody{past ? "" : " on an upcoming shift"}.
                </Typography>
              )}
            </Box>

            <Box component="section">
              <Typography component="h2" sx={{ mb: 1 }} variant="h6">
                Completed
              </Typography>
              <Box sx={{ mb: 1 }}>
                <Download course={course} list="completed" />
              </Box>
              {course ? (
                <DataRows
                  head={["Name", "Recorded"]}
                  label="Completed"
                  rows={completed.map((r) => ({
                    cells: [r.name, r.recorded],
                    key: String(r.shiftboardId),
                  }))}
                />
              ) : (
                <Typography>Pick a course to see the names.</Typography>
              )}
              <Typography color="text.secondary" variant="body2">
                Recorded is the day this site saved the completion. It can be
                later than the day the course was taken: older completions carry
                the day the site began keeping history.
              </Typography>
            </Box>
          </>
        )}
      </Container>
    </>
  );
};
