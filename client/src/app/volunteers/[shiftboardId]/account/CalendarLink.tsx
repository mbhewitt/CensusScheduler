import {
  Box,
  Button,
  Card,
  CardActions,
  CardContent,
  TextField,
  Typography,
} from "@mui/material";
import { useSnackbar } from "notistack";
import { useState } from "react";
import useSWR from "swr";

import { SnackbarText } from "@/components/general/SnackbarText";
import { fetcherGet, fetcherTrigger } from "@/utils/fetcher";

// #798: a private link a calendar app can subscribe to, in the My profile
// pop-up. Shown only when the server says this is your own account and the
// feature is on.
export const CalendarLink = ({ shiftboardId }: { shiftboardId: number }) => {
  const api = `/api/volunteers/${shiftboardId}/account/calendar`;
  const { data, mutate } = useSWR<{ available: boolean; hasLink: boolean }>(
    api,
    fetcherGet
  );
  const [url, setUrl] = useState("");
  const { enqueueSnackbar } = useSnackbar();

  if (!data?.available) return null;

  const send = async (method: "DELETE" | "POST") => {
    try {
      const res = await fetcherTrigger(api, { arg: { body: {}, method } });
      setUrl(method === "POST" ? res.url : "");
      await mutate();
    } catch (error) {
      enqueueSnackbar(
        <SnackbarText>
          <strong>{(error as Error).message}</strong>
        </SnackbarText>,
        { variant: "error" }
      );
    }
  };

  return (
    <Box component="section" sx={{ mt: 3 }}>
      <Typography component="h2" variant="h4" sx={{ mb: 2 }}>
        Calendar link
      </Typography>
      <Card>
        <CardContent>
          <Typography sx={{ mb: 1 }}>
            See your Census shifts in Google Calendar, Apple Calendar or
            Outlook: make a private link, then add it in your calendar app as a
            calendar to subscribe to. Anyone who has the link can see your
            shifts, so don&apos;t share it. Calendar apps can take a day to show
            a change.
          </Typography>
          {url ? (
            <>
              <TextField
                fullWidth
                label="Your calendar link"
                slotProps={{ input: { readOnly: true } }}
                onFocus={(e) => e.target.select()}
                value={url}
                variant="standard"
              />
              <Typography color="text.secondary" variant="body2">
                Copy it now. It is not shown again.
              </Typography>
            </>
          ) : (
            data.hasLink && (
              <Typography>
                You have a link. Making a new one stops the old one.
              </Typography>
            )
          )}
        </CardContent>
        <CardActions sx={{ justifyContent: "flex-end", px: 2 }}>
          {data.hasLink && (
            <Button onClick={() => send("DELETE")} variant="outlined">
              Turn off link
            </Button>
          )}
          <Button onClick={() => send("POST")} variant="contained">
            {data.hasLink ? "Make a new link" : "Make link"}
          </Button>
        </CardActions>
      </Card>
    </Box>
  );
};
