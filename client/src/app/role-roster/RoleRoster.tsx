"use client";

import { Delete as DeleteIcon } from "@mui/icons-material";
import {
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
import { useSnackbar } from "notistack";
import { useState } from "react";
import useSWR from "swr";

import { ErrorPage } from "@/components/general/ErrorPage";
import { Loading } from "@/components/general/Loading";
import { Hero } from "@/components/layout/Hero";
import type { IResRoleRosterItem } from "@/components/types/roleRoster";
import type { IResRoleRowItem } from "@/components/types/roles";
import { ROLE_ADMIN_ID, ROLE_SUPER_ADMIN_ID } from "@/constants";
import { fetcherGet, fetcherTrigger } from "@/utils/fetcher";

// #588: roles that wait for someone who has not signed in yet
export const RoleRoster = () => {
  const { data, error, mutate } = useSWR<IResRoleRosterItem[]>(
    "/api/role-roster",
    fetcherGet
  );
  const { data: roles } = useSWR<IResRoleRowItem[]>("/api/roles", fetcherGet);
  const [email, setEmail] = useState("");
  const [roleId, setRoleId] = useState("");
  const [search, setSearch] = useState("");
  const { enqueueSnackbar } = useSnackbar();

  if (error) return <ErrorPage />;
  if (!data || !roles) return <Loading />;

  const send = async (method: string, body: unknown) => {
    try {
      await fetcherTrigger("/api/role-roster", { arg: { body, method } });
      await mutate();
      return true;
    } catch (error) {
      if (error instanceof Error) {
        enqueueSnackbar(error.message, { variant: "error" });
      }
      return false;
    }
  };
  const shown = data.filter((e) =>
    `${e.email} ${e.roleName}`.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <>
      <Hero
        imageStyles={{
          backgroundImage: "url(/banners/storage.jpg)",
          backgroundSize: "cover",
        }}
        text="Role roster"
      />
      <Container component="main" sx={{ mb: 6 }}>
        <Typography sx={{ mb: 2 }}>
          Anyone signing in with a listed email address gets that role. This
          happens at every sign-in, so to take a role away from someone, remove
          their entry here as well.
        </Typography>

        <Card sx={{ mb: 3 }}>
          <CardContent>
            <Stack
              component="form"
              onSubmit={async (event: React.FormEvent) => {
                event.preventDefault();
                // keep the role: several people usually get the same one
                if (await send("POST", { email, roleId })) setEmail("");
              }}
              spacing={2}
            >
              <Typography variant="h6">Add an entry</Typography>
              <TextField
                label="Email"
                onChange={(event) => setEmail(event.target.value)}
                required
                type="email"
                value={email}
              />
              <TextField
                label="Role"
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
              <Button
                disabled={!email || !roleId}
                sx={{ alignSelf: "flex-start" }}
                type="submit"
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
              Entries ({data.length})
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
                  key={`${e.email}-${e.roleId}`}
                  secondaryAction={
                    <IconButton
                      aria-label={`Remove ${e.roleName} for ${e.email}`}
                      onClick={() => {
                        if (
                          window.confirm(
                            `Remove ${e.roleName} for ${e.email}? A role they already hold stays.`
                          )
                        ) {
                          send("DELETE", {
                            email: e.email,
                            roleId: e.roleId,
                          });
                        }
                      }}
                    >
                      <DeleteIcon />
                    </IconButton>
                  }
                >
                  <ListItemText
                    primary={`${e.email}: ${e.roleName}`}
                    secondary={
                      e.hasRole
                        ? "Has the role"
                        : e.hasAccount
                          ? "Has an account; gets the role at next sign-in"
                          : "Has not signed in yet"
                    }
                    slotProps={{ primary: { sx: { wordBreak: "break-word" } } }}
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
