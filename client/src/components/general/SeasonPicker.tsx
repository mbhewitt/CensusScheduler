"use client";

import { MenuItem, TextField } from "@mui/material";
import { useSnackbar } from "notistack";
import { useContext } from "react";
import useSWR, { useSWRConfig } from "swr";

import type { IContentVersion } from "@/components/content/ContentEditor";
import { SnackbarText } from "@/components/general/SnackbarText";
import { type ISeason, SEASON_SETTING, type TSeason } from "@/lib/season";
import { DeveloperModeContext } from "@/state/developer-mode/context";
import { SessionContext } from "@/state/session/context";
import { checkIsContentEditor } from "@/utils/checkIsRoleExist";
import { fetcherGet } from "@/utils/fetcher";

const LABELS: Record<TSeason, string> = {
  event: "Event under way",
  full: "All shifts filled",
  off: "Off season (shifts not released yet)",
  open: "Shifts open",
  survey: "Survey",
};
const SETTING_URL = `/api/content/${SEASON_SETTING}`;

// Which message Home leads with (#784): the data's suggestion by default,
// pinned by an editor if that's wrong. Saved as published copy, so it has the
// same history as the rest.
export const SeasonPicker = () => {
  const {
    developerModeState: { accountType },
  } = useContext(DeveloperModeContext);
  const {
    sessionState: {
      user: { roleList },
    },
  } = useContext(SessionContext);
  const isEditor = checkIsContentEditor(accountType, roleList);
  const { data } = useSWR<ISeason>("/api/season", fetcherGet);
  const { data: versions, mutate: mutateVersions } = useSWR<IContentVersion[]>(
    isEditor ? SETTING_URL : null,
    fetcherGet
  );
  const { mutate } = useSWRConfig();
  const { enqueueSnackbar } = useSnackbar();

  if (!isEditor || !data || !versions) return null;

  const choose = async (value: string) => {
    const head =
      versions.find((v) => v.isCurrent && v.isDraft) ??
      versions.find((v) => v.isCurrent);
    let res = await fetch(SETTING_URL, {
      body: JSON.stringify({ baseId: head?.id ?? null, html: `<p>${value}</p>` }),
      method: "PUT",
    });
    if (res.ok) {
      const { id } = await res.json();
      res = await fetch(SETTING_URL, {
        body: JSON.stringify({ publish: id }),
        method: "POST",
      });
    }
    enqueueSnackbar(
      <SnackbarText>
        {res.ok
          ? "Home message changed for everyone"
          : "Home message could not be changed. Reload and try again."}
      </SnackbarText>,
      { variant: res.ok ? "success" : "error" }
    );
    mutateVersions();
    mutate("/api/season");
  };

  return (
    <TextField
      helperText="Only content editors see this. It changes the message for everyone right away."
      label="Home message"
      onChange={(e) => choose(e.target.value)}
      select
      size="small"
      sx={{ minWidth: { sm: 360, xs: "100%" }, mt: 1 }}
      value={data.chosen}
    >
      <MenuItem value="auto">Automatic (now: {LABELS[data.auto]})</MenuItem>
      {Object.entries(LABELS).map(([value, label]) => (
        <MenuItem key={value} value={value}>
          {label}
        </MenuItem>
      ))}
    </TextField>
  );
};
