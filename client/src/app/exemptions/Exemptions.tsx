"use client";

import { Delete as DeleteIcon } from "@mui/icons-material";
import {
  Autocomplete,
  Button,
  Card,
  CardContent,
  Container,
  IconButton,
  List,
  ListItem,
  ListItemText,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import Link from "next/link";
import { useSnackbar } from "notistack";
import { useState } from "react";
import useSWR from "swr";

import { ErrorPage } from "@/components/general/ErrorPage";
import { Loading } from "@/components/general/Loading";
import { Hero } from "@/components/layout/Hero";
import type { IResExemptions } from "@/components/types/exemptions";
import type { IResVolunteerDefaultItem } from "@/components/types/volunteers";
import { fetcherGet, fetcherTrigger } from "@/utils/fetcher";

// #613: who doesn't need to meet which requirement
export const Exemptions = () => {
  const { data, error, mutate } = useSWR<IResExemptions>(
    "/api/exemptions",
    fetcherGet
  );
  const { data: volunteers } = useSWR<IResVolunteerDefaultItem[]>(
    "/api/volunteers/dropdown",
    fetcherGet
  );
  const [who, setWho] = useState<IResVolunteerDefaultItem | null>(null);
  const [requirement, setRequirement] = useState("");
  const [reason, setReason] = useState("");
  const [search, setSearch] = useState("");
  const { enqueueSnackbar } = useSnackbar();

  if (error) return <ErrorPage />;
  if (!data || !volunteers) return <Loading />;

  const nameOf = (v: { playaName: string; worldName: string }) =>
    `${v.playaName} "${v.worldName}"`;
  const send = async (url: string, method: string, body?: unknown) => {
    try {
      await fetcherTrigger(url, { arg: { body, method } });
      await mutate();
      return true;
    } catch (error) {
      if (error instanceof Error) {
        enqueueSnackbar(error.message, { variant: "error" });
      }
      return false;
    }
  };
  const shown = data.exemptions.filter((e) =>
    `${nameOf(e)} ${e.label}`.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <>
      <Hero
        imageStyles={{
          backgroundImage: "url(/banners/desk-group.jpg)",
          backgroundSize: "cover",
        }}
        text="Exemptions"
      />
      <Container component="main" sx={{ mb: 6 }}>
        <Typography sx={{ mb: 2 }}>
          Someone exempt from a requirement is not asked for it on their
          checklist, and it does not hold anything up for them. Adding one gives
          them the Exempt role; removing that role switches all of their
          exemptions off.
        </Typography>

        <Card sx={{ mb: 3 }}>
          <CardContent>
            <Typography sx={{ mb: 2 }} variant="h6">
              Add an exemption
            </Typography>
            <Stack spacing={2}>
              <Autocomplete
                getOptionKey={(v) => v.shiftboardId}
                getOptionLabel={nameOf}
                isOptionEqualToValue={(a, b) =>
                  a.shiftboardId === b.shiftboardId
                }
                onChange={(_, value) => setWho(value)}
                options={volunteers}
                renderInput={(params) => (
                  <TextField {...params} label="Volunteer" />
                )}
                value={who}
              />
              <TextField
                label="Not required to meet"
                onChange={(event) => setRequirement(event.target.value)}
                select
                value={requirement}
              >
                {data.requirements.map((r) => (
                  <MenuItem key={r.key} value={r.key}>
                    {r.label}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                label="Reason (optional)"
                onChange={(event) => setReason(event.target.value)}
                slotProps={{ htmlInput: { maxLength: 255 } }}
                value={reason}
              />
              <Button
                disabled={!who || !requirement}
                onClick={async () => {
                  const ok = await send("/api/exemptions", "POST", {
                    reason,
                    requirement,
                    shiftboardId: who?.shiftboardId,
                  });
                  // keep the person: several exemptions are often added in a row
                  if (ok) {
                    setRequirement("");
                    setReason("");
                  }
                }}
                sx={{ alignSelf: "flex-start" }}
                variant="contained"
              >
                Add
              </Button>
            </Stack>
          </CardContent>
        </Card>

        <Card>
          <CardContent>
            <Typography sx={{ mb: 1 }} variant="h6">
              Current exemptions
            </Typography>
            <TextField
              label="Search"
              onChange={(event) => setSearch(event.target.value)}
              size="small"
              value={search}
            />
            {shown.length === 0 && (
              <Typography color="text.secondary" sx={{ mt: 2 }}>
                None.
              </Typography>
            )}
            <List dense>
              {shown.map((e) => (
                <ListItem
                  disableGutters
                  key={`${e.shiftboardId}-${e.requirement}`}
                  secondaryAction={
                    <IconButton
                      aria-label={`Remove ${e.label} for ${e.playaName}`}
                      onClick={() => {
                        if (
                          window.confirm(
                            `Remove "${e.label}" for ${nameOf(e)}?`
                          )
                        ) {
                          send(
                            `/api/exemptions?shiftboardId=${e.shiftboardId}&requirement=${encodeURIComponent(e.requirement)}`,
                            "DELETE"
                          );
                        }
                      }}
                    >
                      <DeleteIcon />
                    </IconButton>
                  }
                >
                  <ListItemText
                    primary={
                      <>
                        <Link href={`/volunteers/${e.shiftboardId}/info`}>
                          {nameOf(e)}
                        </Link>
                        {": "}
                        {e.label}
                      </>
                    }
                    secondary={[
                      !e.active && "Off: their Exempt role was removed",
                      e.reason,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  />
                </ListItem>
              ))}
            </List>
          </CardContent>
        </Card>
      </Container>
    </>
  );
};
