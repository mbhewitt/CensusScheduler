"use client";

import { Typography } from "@mui/material";
import useSWR from "swr";

import { factFrom } from "@/lib/facts";
import { fetcherGet } from "@/utils/fetcher";

// Pages with a "CSP" column say what it stands for (#544). The words are
// edited on the Shared text page; published empty, the line goes away.
export const CspLegend = () => {
  const { data } = useSWR<Record<string, { html: string }>>(
    "/api/content",
    fetcherGet
  );
  const slug = "fact.legend.csp";
  const text = factFrom({ [slug]: data?.[slug]?.html }, slug);

  return (
    text && (
      <Typography color="text.secondary" sx={{ mb: 1 }} variant="body2">
        {text}
      </Typography>
    )
  );
};
