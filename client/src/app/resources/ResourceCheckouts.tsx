"use client";

import {
  Autocomplete,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
  Typography,
} from "@mui/material";
import { useState } from "react";
import useSWR from "swr";

import type { IResResourceWithShifts } from "@/components/types/resources";
import { fetcherGet } from "@/utils/fetcher";
import { formatDate } from "@/utils/formatDateTime";

interface IPick {
  id: number;
  label: string;
}

// #702: who has one right now, with the hand-back button, and handing one out.
export const ResourceCheckouts = ({
  resource,
  send,
}: {
  resource: IResResourceWithShifts;
  send: (url: string, method: string, body: object) => Promise<void>;
}) => {
  // state
  // ------------------------------------------------------------
  const [isOpen, setIsOpen] = useState(false);
  const [who, setWho] = useState<IPick | null>(null);
  const [quantity, setQuantity] = useState("1");

  // fetching, mutation
  // ------------------------------------------------------------
  const { data } = useSWR<
    { playaName: string; shiftboardId: number; worldName: string }[]
  >(isOpen ? "/api/volunteers/dropdown" : null, fetcherGet);

  // logic
  // ------------------------------------------------------------
  const url = `/api/resources/${resource.id}/checkouts`;
  const out = resource.out.reduce((total, c) => total + c.quantity, 0);
  const close = () => {
    setIsOpen(false);
    setWho(null);
    setQuantity("1");
  };

  // render
  // ------------------------------------------------------------
  return (
    <Box sx={{ mt: 1 }}>
      {resource.out.map((c) => (
        <Box
          key={c.checkoutId}
          sx={{ alignItems: "center", display: "flex", gap: 1 }}
        >
          <Typography>
            {c.playaName}
            {c.quantity > 1 ? ` × ${c.quantity}` : ""}, out since{" "}
            {formatDate(c.since)}, {c.since.slice(11)}
          </Typography>
          <Button
            aria-label={`Returned by ${c.playaName}`}
            onClick={() => send(url, "PATCH", { checkoutId: c.checkoutId })}
            size="small"
          >
            Returned
          </Button>
        </Box>
      ))}
      {out > resource.quantity && (
        <Chip
          color="warning"
          label={`${out} out, ${resource.quantity} in the catalogue`}
          size="small"
        />
      )}
      <Box>
        <Button onClick={() => setIsOpen(true)} size="small" variant="outlined">
          Check out
        </Button>
      </Box>

      <Dialog fullWidth onClose={close} open={isOpen}>
        <DialogTitle>Check out {resource.name}</DialogTitle>
        <DialogContent>
          <Autocomplete
            isOptionEqualToValue={(a, b) => a.id === b.id}
            loading={isOpen && !data}
            onChange={(_event, value) => setWho(value)}
            options={(data ?? []).map((v) => ({
              id: v.shiftboardId,
              label: `${v.playaName} "${v.worldName}"`,
            }))}
            renderInput={(params) => (
              <TextField {...params} label="Volunteer" margin="dense" />
            )}
            renderOption={(props, option) => (
              <li {...props} key={option.id}>
                {option.label}
              </li>
            )}
            value={who}
          />
          <TextField
            fullWidth
            label="How many"
            margin="dense"
            onChange={(e) => setQuantity(e.target.value)}
            type="number"
            value={quantity}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={close}>Cancel</Button>
          <Button
            disabled={!who}
            onClick={async () => {
              await send(url, "POST", {
                quantity: Number(quantity),
                shiftboardId: who?.id,
              });
              close();
            }}
          >
            Check out
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};
