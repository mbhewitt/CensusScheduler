"use client";

import { ExpandMore as ExpandMoreIcon } from "@mui/icons-material";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Autocomplete,
  Box,
  Button,
  Checkbox,
  Container,
  FormControlLabel,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { useSnackbar } from "notistack";
import { useState } from "react";
import useSWR from "swr";

import { ErrorPage } from "@/components/general/ErrorPage";
import { Loading } from "@/components/general/Loading";
import { SnackbarText } from "@/components/general/SnackbarText";
import { Hero } from "@/components/layout/Hero";
import type { IVolunteerOption } from "@/components/types";
import { fetcherGet, fetcherTrigger } from "@/utils/fetcher";

const URL = "/api/photos/archive";

interface IFolder {
  category: string;
  confirmed: number;
  creditShiftboardId: null | number;
  folder: string;
  proposed: number;
  skipped: number;
  total: number;
  year: null | number;
}

interface IFile {
  category: string;
  date: null | string;
  driveId: string;
  name: string;
  status: string;
  year: null | number;
}

const Folder = ({
  folder,
  onSaved,
  people,
}: {
  folder: IFolder;
  onSaved: () => Promise<unknown>;
  people: IVolunteerOption[];
}) => {
  const [open, setOpen] = useState(false);
  const [year, setYear] = useState(folder.year ? String(folder.year) : "");
  const [category, setCategory] = useState(folder.category);
  const [credit, setCredit] = useState(folder.creditShiftboardId);
  const [chosen, setChosen] = useState<string[]>([]);
  const { data: files, mutate } = useSWR<IFile[]>(
    open ? `${URL}?folder=${encodeURIComponent(folder.folder)}` : null,
    fetcherGet
  );
  const { enqueueSnackbar } = useSnackbar();

  const count = chosen.length || folder.proposed;
  const decide = async (status: string) => {
    try {
      const { updated } = await fetcherTrigger(URL, {
        arg: {
          body: {
            category,
            creditShiftboardId: credit,
            driveIds: chosen.length ? chosen : undefined,
            folder: folder.folder,
            status,
            year: year ? Number(year) : null,
          },
          method: "PUT",
        },
      });
      setChosen([]);
      await Promise.all([onSaved(), mutate()]);
      enqueueSnackbar(
        <SnackbarText>
          {status === "confirmed" ? "Confirmed" : "Skipped"} {updated}
        </SnackbarText>,
        { variant: "success" }
      );
    } catch (err) {
      enqueueSnackbar(<SnackbarText>{(err as Error).message}</SnackbarText>, {
        variant: "error",
      });
    }
  };

  const name = folder.folder || "(top folder)";
  return (
    <Accordion expanded={open} onChange={(_, v) => setOpen(v)}>
      <AccordionSummary expandIcon={<ExpandMoreIcon />}>
        <Box>
          <Typography sx={{ wordBreak: "break-word" }}>{name}</Typography>
          <Typography color="text.secondary" variant="body2">
            {folder.total} {folder.total === 1 ? "picture" : "pictures"}:{" "}
            {folder.proposed} to check, {folder.confirmed} confirmed,{" "}
            {folder.skipped} skipped
          </Typography>
        </Box>
      </AccordionSummary>
      <AccordionDetails>
        <Stack spacing={2}>
          <Stack direction={{ sm: "row", xs: "column" }} spacing={2}>
            <TextField
              label="Year"
              onChange={(e) => setYear(e.target.value)}
              size="small"
              sx={{ width: { sm: 110 } }}
              type="number"
              value={year}
            />
            <TextField
              label="Category"
              onChange={(e) => setCategory(e.target.value)}
              size="small"
              value={category}
            />
            <Autocomplete
              onChange={(_, v) => setCredit(v?.shiftboardId ?? null)}
              options={people}
              renderInput={(params) => (
                <TextField {...params} label="Photographer" size="small" />
              )}
              sx={{ flexGrow: 1 }}
              value={people.find((p) => p.shiftboardId === credit) ?? null}
            />
          </Stack>
          <Stack direction="row" spacing={1}>
            <Button
              disabled={!count || !year}
              onClick={() => decide("confirmed")}
              variant="contained"
            >
              Confirm {count}
              {chosen.length ? " chosen" : ""}
            </Button>
            <Button
              disabled={!count}
              onClick={() => decide("skipped")}
              variant="outlined"
            >
              Skip {count}
              {chosen.length ? " chosen" : ""}
            </Button>
          </Stack>
          {!files && <Loading />}
          {files?.map((f) => (
            <Stack
              alignItems="center"
              direction="row"
              flexWrap="wrap"
              gap={1}
              key={f.driveId}
            >
              <FormControlLabel
                control={
                  <Checkbox
                    checked={chosen.includes(f.driveId)}
                    onChange={(e) =>
                      setChosen(
                        e.target.checked
                          ? [...chosen, f.driveId]
                          : chosen.filter((id) => id !== f.driveId)
                      )
                    }
                  />
                }
                label={f.name}
                sx={{ wordBreak: "break-all" }}
              />
              <Typography color="text.secondary" variant="body2">
                {[f.date, f.year, f.category, f.status]
                  .filter(Boolean)
                  .join(" · ")}
              </Typography>
              <a
                href={`https://drive.google.com/file/d/${encodeURIComponent(f.driveId)}/view`}
                rel="noreferrer"
                target="_blank"
              >
                Open in Drive
              </a>
            </Stack>
          ))}
        </Stack>
      </AccordionDetails>
    </Accordion>
  );
};

export const PhotoArchive = () => {
  const { data, error, mutate } = useSWR<IFolder[]>(URL, fetcherGet);
  const { data: volunteers } = useSWR<
    { playaName: string; shiftboardId: number; worldName: string }[]
  >("/api/volunteers/dropdown", fetcherGet);

  if (error) return <ErrorPage />;
  if (!data || !volunteers) return <Loading />;
  const people = volunteers.map((v) => ({
    label: `${v.playaName} "${v.worldName}"`,
    shiftboardId: v.shiftboardId,
  }));
  return (
    <>
      <Hero
        imageStyles={{
          backgroundImage: "url(/banners/desk-group.jpg)",
          backgroundSize: "cover",
        }}
        text="Photo archive"
      />
      <Container component="main" sx={{ mb: 6 }}>
        <Typography sx={{ mb: 2 }}>
          Older Census photos on Drive, one folder at a time. Check the year and
          category read from the folder name, name the photographer if you know,
          then confirm. Tick single files to treat them differently. The files
          stay where they are, and only curators see this list.
        </Typography>
        {!data.length && (
          <Typography>No folder listing has been imported yet.</Typography>
        )}
        {data.map((f) => (
          <Folder
            folder={f}
            key={f.folder}
            onSaved={() => mutate()}
            people={people}
          />
        ))}
      </Container>
    </>
  );
};
