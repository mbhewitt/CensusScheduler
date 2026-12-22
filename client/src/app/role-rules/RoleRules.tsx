"use client";

import { ExpandMore as ExpandMoreIcon } from "@mui/icons-material";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Autocomplete,
  Button,
  Card,
  CardContent,
  Container,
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
import type {
  IResRoleRulePerson,
  IResRoleRules,
} from "@/components/types/roleRules";
import type { IResRoleRowItem } from "@/components/types/roles";
import { ROLE_ADMIN_ID, ROLE_SUPER_ADMIN_ID } from "@/constants";
import { fetcherGet, fetcherTrigger } from "@/utils/fetcher";

const STATUS: Record<IResRoleRulePerson["status"], string> = {
  at_sign_in: "Gets it at first sign-in",
  by_hand: "Already signed in: add by hand",
  has: "Has the role",
  removed: "Role was taken away; stays away",
};

// #426: roles earned from shift history, granted at first sign-in
export const RoleRules = () => {
  const { data, error, mutate } = useSWR<IResRoleRules>(
    "/api/role-rules",
    fetcherGet
  );
  const { data: roles } = useSWR<IResRoleRowItem[]>("/api/roles", fetcherGet);
  const [roleId, setRoleId] = useState("");
  const [category, setCategory] = useState("");
  const [minCount, setMinCount] = useState("2");
  const [years, setYears] = useState("5");
  const { enqueueSnackbar } = useSnackbar();

  if (error) return <ErrorPage />;
  if (!data || !roles) return <Loading />;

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

  return (
    <>
      <Hero
        imageStyles={{
          backgroundImage: "url(/banners/storage.jpg)",
          backgroundSize: "cover",
        }}
        text="Roles on join"
      />
      <Container component="main" sx={{ mb: 6 }}>
        <Typography sx={{ mb: 2 }}>
          When someone signs in for the first time, they get each role below
          that their past shifts earn. Only shifts they were checked in to
          count. A role that was taken away is not given back.
        </Typography>

        {data.rules.length === 0 && (
          <Typography color="text.secondary" sx={{ mb: 2 }}>
            No rules yet.
          </Typography>
        )}
        {data.rules.map((rule) => {
          const waiting = rule.people.filter((p) => p.status !== "has");
          const summary = `${rule.roleName}: ${rule.minCount}+ "${rule.shiftCategory}" shifts in ${rule.years} years`;
          return (
            <Accordion key={rule.id}>
              <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                <Stack>
                  <Typography>{summary}</Typography>
                  <Typography color="text.secondary" variant="body2">
                    {rule.people.length} match, {waiting.length} without the
                    role
                  </Typography>
                </Stack>
              </AccordionSummary>
              <AccordionDetails>
                <List dense>
                  {waiting.map((p) => (
                    <ListItem disableGutters key={p.shiftboardId}>
                      <ListItemText
                        primary={
                          p.status === "by_hand" ? (
                            <Link href={`/volunteers/${p.shiftboardId}/info`}>
                              {p.name}
                            </Link>
                          ) : (
                            p.name
                          )
                        }
                        secondary={`${p.shifts} shifts. ${STATUS[p.status]}`}
                      />
                    </ListItem>
                  ))}
                </List>
                <Button
                  color="error"
                  onClick={() => {
                    if (
                      window.confirm(
                        `Delete the rule "${summary}"? Roles already given stay.`
                      )
                    ) {
                      send(`/api/role-rules?ruleId=${rule.id}`, "DELETE");
                    }
                  }}
                >
                  Delete rule
                </Button>
              </AccordionDetails>
            </Accordion>
          );
        })}

        <Card sx={{ mt: 3 }}>
          <CardContent>
            <Stack
              component="form"
              onSubmit={async (event: React.FormEvent) => {
                event.preventDefault();
                const ok = await send("/api/role-rules", "POST", {
                  minCount: Number(minCount),
                  roleId: Number(roleId),
                  shiftCategory: category,
                  years: Number(years),
                });
                if (ok) setRoleId("");
              }}
              spacing={2}
            >
              <Typography variant="h6">Add a rule</Typography>
              <TextField
                label="Role to give"
                onChange={(event) => setRoleId(event.target.value)}
                required
                select
                value={roleId}
              >
                {roles
                  .filter(
                    ({ id }) =>
                      id !== ROLE_SUPER_ADMIN_ID && id !== ROLE_ADMIN_ID
                  )
                  .map(({ id, name }) => (
                    <MenuItem key={id} value={id}>
                      {name}
                    </MenuItem>
                  ))}
              </TextField>
              <Autocomplete
                freeSolo
                inputValue={category}
                onInputChange={(_, value) => setCategory(value)}
                options={data.categories}
                renderInput={(params) => (
                  <TextField
                    {...params}
                    helperText="% matches anything: %Sampling is every sampling category"
                    label="Shift category"
                    required
                  />
                )}
              />
              <TextField
                label="Completed shifts needed"
                onChange={(event) => setMinCount(event.target.value)}
                required
                slotProps={{ htmlInput: { min: 1 } }}
                type="number"
                value={minCount}
              />
              <TextField
                label="Within how many years"
                onChange={(event) => setYears(event.target.value)}
                required
                slotProps={{ htmlInput: { min: 1 } }}
                type="number"
                value={years}
              />
              <Button
                disabled={!roleId || !category}
                sx={{ alignSelf: "flex-start" }}
                type="submit"
                variant="contained"
              >
                Add rule
              </Button>
            </Stack>
          </CardContent>
        </Card>
      </Container>
    </>
  );
};
