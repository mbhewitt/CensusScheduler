import { Autocomplete, TextField } from "@mui/material";
import useSWR from "swr";

import { fetcherGet } from "@/utils/fetcher";

interface INoticeItem {
  html: string;
  tag: string;
  targets: { id: number; kind: string; label: string }[];
}

// #882: which notices (op_content notice.<tag>) show on this shift time /
// type / category / position. Saves on change, outside the form's Save —
// only for rows that exist (id > 0). Notice text is edited on /notices.
export const NoticeTagsField = ({
  id,
  kind,
}: {
  id: number;
  kind: "category" | "position" | "time" | "type";
}) => {
  const { data, mutate } = useSWR<INoticeItem[]>("/api/notices", fetcherGet);
  if (id <= 0) {
    return (
      <TextField
        disabled
        fullWidth
        helperText="Save first, then add notices."
        label="Notices"
        variant="standard"
      />
    );
  }
  const value = (data ?? [])
    .filter((n) => n.targets.some((t) => t.kind === kind && t.id === id))
    .map((n) => n.tag);

  return (
    <Autocomplete
      disabled={!data}
      multiple
      onChange={async (_event, tags) => {
        await fetch("/api/notices", {
          body: JSON.stringify({ id, kind, tags }),
          method: "PUT",
        });
        mutate();
      }}
      options={(data ?? []).map((n) => n.tag)}
      renderInput={(params) => (
        <TextField
          {...params}
          helperText="Saved right away. Edit notice text on the Notices page."
          label="Notices"
          variant="standard"
        />
      )}
      value={value}
    />
  );
};
