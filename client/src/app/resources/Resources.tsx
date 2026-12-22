"use client";

import {
  Add as AddIcon,
  Delete as DeleteIcon,
  Edit as EditIcon,
} from "@mui/icons-material";
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  TextField,
  Typography,
} from "@mui/material";
import Link from "next/link";
import { useSnackbar } from "notistack";
import { useState } from "react";
import useSWR from "swr";

import { ResourceCheckouts } from "@/app/resources/ResourceCheckouts";
import { ErrorPage } from "@/components/general/ErrorPage";
import { Loading } from "@/components/general/Loading";
import { SnackbarText } from "@/components/general/SnackbarText";
import { Hero } from "@/components/layout/Hero";
import type { IResResourceWithShifts } from "@/components/types/resources";
import { fetcherGet, fetcherTrigger } from "@/utils/fetcher";
import { formatDateName, formatTime } from "@/utils/formatDateTime";

const BLANK = { id: 0, name: "", notes: "", quantity: "1", type: "" };

export const Resources = () => {
  // state
  // ------------------------------------------------------------
  const [editing, setEditing] = useState<typeof BLANK>();
  const [removing, setRemoving] = useState<IResResourceWithShifts>();

  // fetching, mutation
  // ------------------------------------------------------------
  const { data, error, mutate } = useSWR<IResResourceWithShifts[]>(
    "/api/resources",
    fetcherGet
  );

  // other hooks
  // ------------------------------------------------------------
  const { enqueueSnackbar } = useSnackbar();

  // logic
  // ------------------------------------------------------------
  if (error) return <ErrorPage />;
  if (!data) return <Loading />;

  const send = async (url: string, method: string, body?: object) => {
    try {
      await fetcherTrigger(url, { arg: { body, method } });
      setEditing(undefined);
      setRemoving(undefined);
      mutate();
    } catch (err) {
      enqueueSnackbar(<SnackbarText>{(err as Error).message}</SnackbarText>, {
        persist: true,
        variant: "error",
      });
    }
  };
  const save = () => {
    if (!editing) return;
    const { id, ...rest } = editing;
    send(
      id ? `/api/resources/${id}` : "/api/resources",
      id ? "PATCH" : "POST",
      { ...rest, quantity: Number(rest.quantity) }
    );
  };
  const field = (
    label: string,
    key: "name" | "notes" | "quantity" | "type",
    props: object = {}
  ) => (
    <TextField
      fullWidth
      label={label}
      margin="dense"
      onChange={(e) =>
        setEditing((now) => now && { ...now, [key]: e.target.value })
      }
      value={editing?.[key] ?? ""}
      {...props}
    />
  );

  // render
  // ------------------------------------------------------------
  return (
    <>
      <Hero
        imageStyles={{
          backgroundImage: "url(/banners/databeast-volunteers-riding.jpg)",
          backgroundSize: "cover",
        }}
        text="Resources"
      />
      <Container component="main" sx={{ mb: 6 }}>
        <Typography sx={{ mb: 2 }}>
          Gear that shifts take with them. Assign it on a shift&apos;s page.
        </Typography>
        <Button
          onClick={() => setEditing(BLANK)}
          startIcon={<AddIcon />}
          sx={{ mb: 2 }}
          variant="contained"
        >
          Add resource
        </Button>
        {data.length === 0 && <Typography>No resources yet.</Typography>}
        {data.map((r) => (
          <Card component="section" key={r.id} sx={{ mb: 2 }}>
            <CardContent>
              <Box sx={{ alignItems: "center", display: "flex", gap: 1 }}>
                <Typography component="h2" sx={{ flexGrow: 1 }} variant="h6">
                  {r.name}
                </Typography>
                <IconButton
                  aria-label={`Edit ${r.name}`}
                  onClick={() =>
                    setEditing({ ...r, quantity: String(r.quantity) })
                  }
                >
                  <EditIcon />
                </IconButton>
                <IconButton
                  aria-label={`Delete ${r.name}`}
                  onClick={() => setRemoving(r)}
                >
                  <DeleteIcon />
                </IconButton>
              </Box>
              <Typography>
                {[r.type, `${r.quantity} available`, r.notes]
                  .filter(Boolean)
                  .join(" · ")}
              </Typography>
              <ResourceCheckouts resource={r} send={send} />
              {r.shifts.map((s) => (
                <Box
                  key={s.timeId}
                  sx={{ display: "flex", flexWrap: "wrap", gap: 1, mt: 1 }}
                >
                  <Link href={`/shifts/${s.timeId}/volunteers`}>
                    {s.date ? `${formatDateName(s.date, s.dateName)}, ` : ""}
                    {formatTime(s.startTime, s.endTime)} {s.shiftName}
                  </Link>
                  {r.quantity > 1 && <span>× {s.quantity}</span>}
                  {s.inUse > r.quantity && (
                    <Chip color="warning" label="Double-booked" size="small" />
                  )}
                </Box>
              ))}
            </CardContent>
          </Card>
        ))}
      </Container>

      <Dialog
        fullWidth
        onClose={() => setEditing(undefined)}
        open={Boolean(editing)}
      >
        <DialogTitle>
          {editing?.id ? "Edit resource" : "Add resource"}
        </DialogTitle>
        <DialogContent>
          {field("Name", "name")}
          {field("Type (radio, clicker, ...)", "type")}
          {field("How many there are", "quantity", { type: "number" })}
          {field("Notes", "notes", { multiline: true })}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEditing(undefined)}>Cancel</Button>
          <Button disabled={!editing?.name.trim()} onClick={save}>
            Save
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog onClose={() => setRemoving(undefined)} open={Boolean(removing)}>
        <DialogTitle>Delete {removing?.name}?</DialogTitle>
        <DialogContent>
          <Typography>It comes off every shift it is assigned to.</Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setRemoving(undefined)}>Cancel</Button>
          <Button
            onClick={() => send(`/api/resources/${removing?.id}`, "DELETE")}
          >
            Delete
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};
