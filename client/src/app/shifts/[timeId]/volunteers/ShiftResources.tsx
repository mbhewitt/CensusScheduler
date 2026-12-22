"use client";

import { Close as CloseIcon } from "@mui/icons-material";
import {
  Alert,
  Box,
  Button,
  IconButton,
  List,
  ListItem,
  ListItemText,
  MenuItem,
  TextField,
  Typography,
} from "@mui/material";
import { useSnackbar } from "notistack";
import { useState } from "react";
import useSWR from "swr";

import { SnackbarText } from "@/components/general/SnackbarText";
import type { IResShiftResources } from "@/components/types/resources";
import { fetcherGet, fetcherTrigger } from "@/utils/fetcher";

// #702: the gear this shift takes. Shows nothing to those the API refuses, and
// nothing until there is something to show or assign.
export const ShiftResources = ({ timeId }: { timeId: string }) => {
  // state
  // ------------------------------------------------------------
  const [resourceId, setResourceId] = useState("");
  const [quantity, setQuantity] = useState("1");

  // fetching, mutation
  // ------------------------------------------------------------
  const url = `/api/shifts/${timeId}/resources`;
  const { data, mutate } = useSWR<IResShiftResources>(url, fetcherGet, {
    shouldRetryOnError: false,
  });

  // other hooks
  // ------------------------------------------------------------
  const { enqueueSnackbar } = useSnackbar();

  // logic
  // ------------------------------------------------------------
  if (!data || (!data.assigned.length && !data.catalogue?.length)) return null;

  const send = async (path: string, method: string, body?: object) => {
    try {
      await fetcherTrigger(path, { arg: { body, method } });
      setResourceId("");
      setQuantity("1");
      mutate();
    } catch (err) {
      enqueueSnackbar(<SnackbarText>{(err as Error).message}</SnackbarText>, {
        persist: true,
        variant: "error",
      });
    }
  };

  // render
  // ------------------------------------------------------------
  return (
    <Box component="section" sx={{ mt: 4 }}>
      <Typography component="h2" variant="h5">
        Resources
      </Typography>
      {data.assigned.length === 0 && <Typography>None assigned.</Typography>}
      <List dense>
        {data.assigned.map((r) => (
          <ListItem
            disableGutters
            key={r.id}
            secondaryAction={
              data.catalogue && (
                <IconButton
                  aria-label={`Remove ${r.name}`}
                  onClick={() => send(`${url}?resourceId=${r.id}`, "DELETE")}
                >
                  <CloseIcon />
                </IconButton>
              )
            }
          >
            <ListItemText
              primary={r.quantity > 1 ? `${r.name} × ${r.taken}` : r.name}
              secondary={r.notes || r.type}
            />
          </ListItem>
        ))}
      </List>
      {data.assigned
        .filter((r) => r.inUse > r.quantity)
        .map((r) => (
          <Alert key={r.id} severity="warning" sx={{ mb: 1 }}>
            Double-booked: {r.name}. {r.inUse} wanted at once, {r.quantity}{" "}
            available.
          </Alert>
        ))}
      {data.catalogue && data.catalogue.length > 0 && (
        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 2, mt: 1 }}>
          <TextField
            label="Resource"
            onChange={(e) => setResourceId(e.target.value)}
            select
            size="small"
            sx={{ minWidth: 200 }}
            value={resourceId}
          >
            {data.catalogue.map((r) => (
              <MenuItem key={r.id} value={String(r.id)}>
                {r.name}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            label="How many"
            onChange={(e) => setQuantity(e.target.value)}
            size="small"
            slotProps={{ htmlInput: { min: 1 } }}
            sx={{ width: 110 }}
            type="number"
            value={quantity}
          />
          <Button
            disabled={!resourceId}
            onClick={() =>
              send(url, "POST", {
                quantity: Number(quantity),
                resourceId: Number(resourceId),
              })
            }
            variant="outlined"
          >
            Assign
          </Button>
        </Box>
      )}
    </Box>
  );
};
