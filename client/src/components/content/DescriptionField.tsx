"use client";

import { History as HistoryIcon } from "@mui/icons-material";
import { Box, Button, FormHelperText, Stack, Typography } from "@mui/material";
import dynamic from "next/dynamic";
import { useState } from "react";
import useSWR from "swr";

import type { IContentVersion } from "@/components/content/ContentEditor";
import { VersionHistoryDialog } from "@/components/content/EditableContent";
import { fetcherGet } from "@/utils/fetcher";
import { textToHtml } from "@/utils/richText";

const RichTextField = dynamic(
  () => import("@/components/content/RichTextField"),
  { ssr: false }
);

interface IDescriptionFieldProps {
  helperText?: string;
  // omit while creating: nothing to show yet
  history?: { id: number; kind: "position" | "type" };
  label: string;
  onChange: (html: string) => void;
  value: string;
}

// Rich-text description on the shift type / position forms
// (#795 a2). Saved with the form; History lists past versions (who + when)
// and "Use this version" puts one back in the field to save.
export const DescriptionField = ({
  helperText,
  history,
  label,
  onChange,
  value,
}: IDescriptionFieldProps) => {
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const { data: versions } = useSWR<IContentVersion[]>(
    isHistoryOpen && history
      ? `/api/history/${history.kind}/${history.id}`
      : null,
    fetcherGet
  );

  return (
    <Box>
      <Stack alignItems="center" direction="row" justifyContent="space-between">
        <Typography color="text.secondary" variant="caption">
          {label}
        </Typography>
        {history && (
          <Button
            onClick={() => setIsHistoryOpen(true)}
            size="small"
            startIcon={<HistoryIcon />}
          >
            History
          </Button>
        )}
      </Stack>
      <RichTextField onChange={onChange} value={value} />
      {helperText && <FormHelperText>{helperText}</FormHelperText>}
      {isHistoryOpen && versions && (
        <VersionHistoryDialog
          isPickDisabled={(v) => textToHtml(v.html) === textToHtml(value)}
          label={(v) => ({
            primary: v.savedAt ? v.savedAt.slice(0, 16) : "Earliest kept",
            secondary: `${v.changedBy ?? "system"}${v.id === versions[0]?.id ? " (saved now)" : ""}`,
          })}
          onClose={() => setIsHistoryOpen(false)}
          onPick={(v) => {
            onChange(textToHtml(v.html));
            setIsHistoryOpen(false);
          }}
          pickLabel="Use this version"
          versions={versions}
        />
      )}
    </Box>
  );
};
