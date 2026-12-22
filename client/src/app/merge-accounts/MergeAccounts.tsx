"use client";

import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Card,
  CardContent,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  List,
  ListItem,
  ListItemText,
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
import type {
  IResMergeAccount,
  IResMergeLists,
} from "@/components/types/mergeAccounts";
import type { IResVolunteerDefaultItem } from "@/components/types/volunteers";
import { fetcherGet, fetcherTrigger } from "@/utils/fetcher";
import { formatDateYear } from "@/utils/formatDateTime";

interface IPair {
  primary: IResMergeAccount;
  secondary: IResMergeAccount;
}

// a volunteer picked from the list, or an id typed by hand
const idOf = (text: string) => Number(text.match(/(\d+)\)?\s*$/)?.[1] ?? 0);

const Holds = ({
  account,
  title,
}: {
  account: IResMergeAccount;
  title: string;
}) => (
  <Card sx={{ flex: "1 1 280px" }} variant="outlined">
    <CardContent>
      <Typography component="h3" variant="h6">
        {title}
      </Typography>
      <Typography sx={{ fontWeight: "bold" }}>
        {account.playaName || "No playa name"} ({account.shiftboardId})
      </Typography>
      <Typography>{account.worldName}</Typography>
      <Typography sx={{ overflowWrap: "anywhere" }}>{account.email}</Typography>
      <Typography sx={{ mt: 1 }}>
        {account.hasAccount
          ? account.signsInWithOkta
            ? "Has signed in with a Burner Profile"
            : "Has an account, no Burner Profile sign-in"
          : "No account in this app"}
      </Typography>
      <Typography>Signups this season: {account.shifts}</Typography>
      <Typography>Shifts in the record: {account.historyShifts}</Typography>
      <Typography>SAPs: {account.saps}</Typography>
      <Typography>Roles: {account.roles.join(", ") || "none"}</Typography>
    </CardContent>
  </Card>
);

export const MergeAccounts = () => {
  // state
  // ------------------------------------------------------------
  const [keepText, setKeepText] = useState("");
  const [otherText, setOtherText] = useState("");
  const [pair, setPair] = useState<IPair>();
  const [confirming, setConfirming] = useState(false);

  // fetching, mutation
  // ------------------------------------------------------------
  const { data, error, mutate } = useSWR<IResMergeLists>(
    "/api/merge-accounts",
    fetcherGet
  );
  const { data: volunteers, mutate: mutateVolunteers } = useSWR<
    IResVolunteerDefaultItem[]
  >("/api/volunteers/dropdown", fetcherGet);

  // other hooks
  // ------------------------------------------------------------
  const { enqueueSnackbar } = useSnackbar();

  // logic
  // ------------------------------------------------------------
  if (error) return <ErrorPage />;
  if (!data || !volunteers) return <Loading />;

  const options = volunteers.map(
    (v) => `${v.playaName} "${v.worldName}" (${v.shiftboardId})`
  );
  const say = (message: string, variant: "error" | "success") =>
    enqueueSnackbar(<SnackbarText>{message}</SnackbarText>, {
      persist: variant === "error",
      variant,
    });
  const review = async (primaryId: number, secondaryId: number) => {
    setPair(undefined);
    try {
      setPair(
        await fetcherGet(
          `/api/merge-accounts?primaryId=${primaryId}&secondaryId=${secondaryId}`
        )
      );
    } catch (err) {
      say((err as Error).message, "error");
    }
  };
  const merge = async () => {
    if (!pair) return;
    setConfirming(false);
    try {
      await fetcherTrigger("/api/merge-accounts", {
        arg: {
          body: {
            primaryId: pair.primary.shiftboardId,
            secondaryId: pair.secondary.shiftboardId,
          },
          method: "POST",
        },
      });
      say("Accounts merged", "success");
      setPair(undefined);
      setKeepText("");
      setOtherText("");
      mutate();
      mutateVolunteers();
    } catch (err) {
      say((err as Error).message, "error");
    }
  };
  const pick = (
    label: string,
    value: string,
    onChange: (text: string) => void
  ) => (
    <Autocomplete
      freeSolo
      inputValue={value}
      onInputChange={(_, text) => {
        onChange(text);
        setPair(undefined);
      }}
      options={options}
      renderInput={(params) => <TextField {...params} label={label} />}
      sx={{ flex: "1 1 280px" }}
    />
  );

  // render
  // ------------------------------------------------------------
  return (
    <>
      <Hero
        imageStyles={{
          backgroundImage: "url(/banners/desk-group.jpg)",
          backgroundSize: "cover",
        }}
        text="Merge accounts"
      />
      <Container component="main" sx={{ mb: 6 }}>
        <Typography sx={{ mb: 3 }}>
          When one person has two Shiftboard ids, merge the second into the
          account they use. Signups, roles, SAPs and past shifts then count for
          that account, and signing in with either email reaches it.
        </Typography>
        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 2, mb: 2 }}>
          {pick("Account to keep", keepText, setKeepText)}
          {pick("Merge into it (name or id)", otherText, setOtherText)}
        </Box>
        <Button
          disabled={!idOf(keepText) || !idOf(otherText)}
          onClick={() => review(idOf(keepText), idOf(otherText))}
          variant="outlined"
        >
          Compare
        </Button>

        {pair && (
          <Box component="section" sx={{ mt: 3 }}>
            <Box sx={{ display: "flex", flexWrap: "wrap", gap: 2, mb: 2 }}>
              <Holds account={pair.primary} title="Keep" />
              <Holds account={pair.secondary} title="Merge into it" />
            </Box>
            <Button onClick={() => setConfirming(true)} variant="contained">
              Merge
            </Button>
          </Box>
        )}

        <Box component="section" sx={{ mt: 4 }}>
          <Typography component="h2" variant="h5">
            Possible duplicates
          </Typography>
          <Typography>
            Accounts that share an email or a world name. Check before merging:
            two people can share either.
          </Typography>
          {data.suspects.length === 0 && (
            <Alert severity="info" sx={{ mt: 2 }}>
              None found.
            </Alert>
          )}
          <List>
            {data.suspects.map(({ accounts: [a, b], reason }) => (
              <ListItem
                disableGutters
                key={`${a.shiftboardId}-${b.shiftboardId}`}
                sx={{ flexWrap: "wrap", gap: 1 }}
              >
                <ListItemText
                  primary={`${a.playaName} (${a.shiftboardId}) and ${b.playaName} (${b.shiftboardId})`}
                  secondary={reason}
                />
                <Button
                  onClick={() => {
                    setKeepText(`${a.shiftboardId}`);
                    setOtherText(`${b.shiftboardId}`);
                    review(a.shiftboardId, b.shiftboardId);
                  }}
                >
                  Compare
                </Button>
              </ListItem>
            ))}
          </List>
        </Box>

        {data.merges.length > 0 && (
          <Box component="section" sx={{ mt: 4 }}>
            <Typography component="h2" variant="h5">
              Merged so far
            </Typography>
            <List>
              {data.merges.map((m) => (
                <ListItem disableGutters key={m.secondaryId}>
                  <ListItemText
                    primary={`${m.secondaryId} into ${m.primaryName} (${m.primaryId})`}
                    secondary={`${formatDateYear(m.createdAt)} by ${m.mergedBy}`}
                  />
                </ListItem>
              ))}
            </List>
          </Box>
        )}
      </Container>

      <Dialog onClose={() => setConfirming(false)} open={confirming}>
        <DialogTitle>Merge these accounts?</DialogTitle>
        <DialogContent>
          <Typography>
            Everything under {pair?.secondary.shiftboardId} moves to{" "}
            {pair?.primary.playaName} ({pair?.primary.shiftboardId}), and{" "}
            {pair?.secondary.shiftboardId} stops being its own account. There is
            no button to undo this.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirming(false)}>Cancel</Button>
          <Button onClick={merge} variant="contained">
            Merge accounts
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};
