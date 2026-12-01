"use client";

import {
  Button,
  Container,
  List,
  ListItem,
  ListItemText,
  TextField,
  Typography,
} from "@mui/material";
import { useState } from "react";
import useSWR from "swr";

import { PasscodeDialogUpdate } from "@/app/volunteers/[shiftboardId]/account/PasscodeDialogUpdate";
import { Hero } from "@/components/layout/Hero";
import { fetcherGet } from "@/utils/fetcher";

interface IMatch {
  email: string;
  playaName: string;
  shiftboardId: number;
  worldName: string;
}

// #940 R2: just enough to confirm who it is, then set a new passcode
export const PasscodeReset = () => {
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<IMatch | null>(null);
  const query = q.trim();
  const { data } = useSWR<IMatch[]>(
    query.length >= 2
      ? `/api/passcode-reset?q=${encodeURIComponent(query)}`
      : null,
    fetcherGet
  );

  return (
    <>
      <Hero
        imageStyles={{
          backgroundImage: "url(/banners/desk-group.jpg)",
          backgroundSize: "cover",
        }}
        text="Reset passcode"
      />
      <Container component="main" sx={{ mb: 6 }}>
        <Typography sx={{ mb: 2 }}>
          Find the volunteer, check it&apos;s them, then set a new passcode they
          can sign in with.
        </Typography>
        <TextField
          autoFocus
          fullWidth
          label="Playa name or default world name"
          onChange={(event) => setQ(event.target.value)}
          value={q}
        />
        {data && !data.length && (
          <Typography color="text.secondary" sx={{ mt: 2 }}>
            No one found.
          </Typography>
        )}
        <List>
          {data?.map((match) => (
            <ListItem
              divider
              key={match.shiftboardId}
              secondaryAction={
                <Button onClick={() => setPicked(match)} variant="outlined">
                  Reset
                </Button>
              }
            >
              <ListItemText
                primary={`${match.playaName} "${match.worldName}"`}
                secondary={match.email || "No email"}
              />
            </ListItem>
          ))}
        </List>
      </Container>
      {picked && (
        <PasscodeDialogUpdate
          handleDialogClose={() => setPicked(null)}
          isDialogOpen
          playaName={picked.playaName}
          shiftboardId={picked.shiftboardId}
          worldName={picked.worldName}
        />
      )}
    </>
  );
};
