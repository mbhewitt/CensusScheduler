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

import { Hero } from "@/components/layout/Hero";
import {
  type Grant,
  GRANTEE_TYPES,
  type Permission,
  PLACES,
  RELATIONSHIPS,
  SUBJECTS,
} from "@/lib/permissions.logic";
import { fetcherGet, fetcherTrigger } from "@/utils/fetcher";

interface IData {
  catalog: Record<Permission, string>;
  grants: (Grant & { id: number; permission: Permission })[];
  includes: { includedRoleId: number; roleId: number }[];
  roles: { id: number; name: string }[];
  windows: { key: string; label: string }[];
}

const WHO = {
  anyone: "Anyone, signed in or not (tablets)",
  role: "A role",
  shift_lead: "The shift's leads",
  signed_in: "Anyone signed in",
};
const TO_WHOM = {
  everyone: "anyone",
  self: "only themselves",
  shift: "people on the same shift",
};
const SUBJECT = { any: "", lead: "leads only", non_lead: "non-leads only" };
const PLACE = { any: "", off_playa: "off playa", on_playa: "on playa" };

const blank = {
  granteeId: "",
  granteeType: "role",
  permission: "",
  place: "any",
  relationship: "everyone",
  subject: "any",
  windowKey: "",
};

// #940 R12: who may do what, edited here instead of in code
export const Permissions = () => {
  const { data, mutate } = useSWR<IData>("/api/permissions", fetcherGet);
  const [form, setForm] = useState(blank);
  const [include, setInclude] = useState({ includedRoleId: "", roleId: "" });
  const { enqueueSnackbar } = useSnackbar();
  if (!data) return null;

  const roleName = (id: null | number) =>
    data.roles.find((r) => r.id === id)?.name ?? `role ${id}`;
  const windowLabel = (key: null | string) =>
    data.windows.find((w) => w.key === key)?.label ?? key;
  const describe = (g: IData["grants"][number]) =>
    [
      g.granteeType === "role" ? roleName(g.granteeId) : WHO[g.granteeType],
      `to ${TO_WHOM[g.relationship]}`,
      SUBJECT[g.subject],
      g.windowKey && windowLabel(g.windowKey),
      PLACE[g.place],
    ]
      .filter(Boolean)
      .join(" · ");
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
  const field = (
    key: keyof typeof blank,
    label: string,
    options: [string, string][]
  ) => (
    <TextField
      label={label}
      onChange={(event) => setForm({ ...form, [key]: event.target.value })}
      select
      size="small"
      sx={{ minWidth: 180 }}
      value={form[key]}
    >
      {options.map(([value, text]) => (
        <MenuItem key={value} value={value}>
          {text}
        </MenuItem>
      ))}
    </TextField>
  );
  const roleOptions = data.roles.map(
    (r) => [String(r.id), r.name] as [string, string]
  );

  return (
    <>
      <Hero
        imageStyles={{
          backgroundImage: "url(/banners/desk-group.jpg)",
          backgroundSize: "cover",
        }}
        text="Permissions"
      />
      <Container component="main" sx={{ mb: 6 }}>
        <Typography sx={{ mb: 2 }}>
          Someone may do something if any line below allows it. Always true,
          whatever is here: Admins keep this page, and nobody sees or writes
          their own review. Every change is kept in the history.
        </Typography>

        <Card sx={{ mb: 3 }}>
          <CardContent>
            <Typography variant="h6" sx={{ mb: 2 }}>
              Allow
            </Typography>
            <Stack direction="row" flexWrap="wrap" gap={2}>
              {field(
                "permission",
                "To",
                Object.entries(data.catalog) as [string, string][]
              )}
              {field(
                "granteeType",
                "Who",
                GRANTEE_TYPES.map((t) => [t, WHO[t]])
              )}
              {form.granteeType === "role" &&
                field("granteeId", "Role", roleOptions)}
              {field(
                "relationship",
                "Acting on",
                RELATIONSHIPS.map((t) => [t, TO_WHOM[t]])
              )}
              {field(
                "subject",
                "Of them",
                SUBJECTS.map((t) => [t, SUBJECT[t] || "anyone"])
              )}
              {field("windowKey", "When", [
                ["", "any time"],
                ...data.windows.map(
                  (w) => [w.key, w.label] as [string, string]
                ),
              ])}
              {field(
                "place",
                "Where",
                PLACES.map((t) => [t, PLACE[t] || "anywhere"])
              )}
              <Button
                disabled={
                  !form.permission ||
                  (form.granteeType === "role" && !form.granteeId)
                }
                onClick={async () => {
                  const ok = await send("/api/permissions", "POST", {
                    grant: {
                      ...form,
                      granteeId:
                        form.granteeType === "role"
                          ? Number(form.granteeId)
                          : null,
                      windowKey: form.windowKey || null,
                    },
                  });
                  if (ok) setForm(blank);
                }}
                variant="contained"
              >
                Add
              </Button>
            </Stack>
          </CardContent>
        </Card>

        {(Object.keys(data.catalog) as Permission[]).map((permission) => (
          <Card key={permission} sx={{ mb: 2 }}>
            <CardContent>
              <Typography variant="h6">{data.catalog[permission]}</Typography>
              <List dense>
                {data.grants
                  .filter((g) => g.permission === permission)
                  .map((g) => (
                    <ListItem
                      key={g.id}
                      secondaryAction={
                        <IconButton
                          aria-label="Remove"
                          onClick={() => {
                            if (window.confirm(`Remove "${describe(g)}"?`)) {
                              send(
                                `/api/permissions?grantId=${g.id}`,
                                "DELETE"
                              );
                            }
                          }}
                        >
                          <DeleteIcon />
                        </IconButton>
                      }
                    >
                      <ListItemText primary={describe(g)} />
                    </ListItem>
                  ))}
              </List>
            </CardContent>
          </Card>
        ))}

        <Card>
          <CardContent>
            <Typography variant="h6">Roles that include other roles</Typography>
            <Typography color="text.secondary" sx={{ mb: 1 }}>
              Holding the first role counts as holding the second too.
            </Typography>
            <List dense>
              {data.includes.map((i) => (
                <ListItem
                  key={`${i.roleId}-${i.includedRoleId}`}
                  secondaryAction={
                    <IconButton
                      aria-label="Remove"
                      onClick={() =>
                        send(
                          `/api/permissions?roleId=${i.roleId}&includedRoleId=${i.includedRoleId}`,
                          "DELETE"
                        )
                      }
                    >
                      <DeleteIcon />
                    </IconButton>
                  }
                >
                  <ListItemText
                    primary={`${roleName(i.roleId)} includes ${roleName(i.includedRoleId)}`}
                  />
                </ListItem>
              ))}
            </List>
            <Stack direction="row" flexWrap="wrap" gap={2}>
              {(["roleId", "includedRoleId"] as const).map((key) => (
                <TextField
                  key={key}
                  label={key === "roleId" ? "Role" : "Includes"}
                  onChange={(event) =>
                    setInclude({ ...include, [key]: event.target.value })
                  }
                  select
                  size="small"
                  sx={{ minWidth: 200 }}
                  value={include[key]}
                >
                  {roleOptions.map(([value, text]) => (
                    <MenuItem key={value} value={value}>
                      {text}
                    </MenuItem>
                  ))}
                </TextField>
              ))}
              <Button
                disabled={
                  !include.roleId ||
                  !include.includedRoleId ||
                  include.roleId === include.includedRoleId
                }
                onClick={async () => {
                  const ok = await send("/api/permissions", "POST", {
                    include: {
                      includedRoleId: Number(include.includedRoleId),
                      roleId: Number(include.roleId),
                    },
                  });
                  if (ok) setInclude({ includedRoleId: "", roleId: "" });
                }}
                variant="contained"
              >
                Add
              </Button>
            </Stack>
          </CardContent>
        </Card>
      </Container>
    </>
  );
};
