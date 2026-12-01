"use client";

import { Container, MenuItem, TextField, Typography } from "@mui/material";
import { useSearchParams } from "next/navigation";
import { useContext, useState } from "react";
import useSWR from "swr";

import { FormAnswers } from "@/app/forms/[formId]/answers/FormAnswers";
import { Schedule } from "@/app/lead-shifts/LeadShifts";
import { Hero } from "@/components/layout/Hero";
import type { IForm } from "@/lib/forms";
import { DeveloperModeContext } from "@/state/developer-mode/context";
import { SessionContext } from "@/state/session/context";
import { checkIsAdmin, checkIsFormEditor } from "@/utils/checkIsRoleExist";
import { fetcherGet } from "@/utils/fetcher";

// #940 R9 (Mew 11/30): one place for results, with a view per purpose,
// instead of a page per form. New views go in `views` below.
export const Results = () => {
  const {
    developerModeState: { accountType },
  } = useContext(DeveloperModeContext);
  const {
    sessionState: {
      user: { roleList },
    },
  } = useContext(SessionContext);
  // forms whose results this person sees (FormEditors: all; #940 R1)
  const { data: forms, error } = useSWR<IForm[]>(
    "/api/forms?all=1",
    fetcherGet,
    {
      shouldRetryOnError: false,
    }
  );
  const views = [
    ...(forms ?? [])
      .filter((f) => f.status === "published")
      .map((f) => ({
        key: `form-${f.formId}`,
        label: `${f.year} ${f.title}: answers, decisions, ranking`,
        render: () => <FormAnswers embedded formId={f.formId} />,
      })),
    ...(checkIsAdmin(accountType, roleList) ||
    checkIsFormEditor(accountType, roleList)
      ? [
          {
            key: "lead-schedule",
            label: "Lead shifts: preferences and schedule",
            render: () => <Schedule />,
          },
        ]
      : []),
  ];
  // ?view=form-12 opens that view (the Forms page links here)
  const [key, setKey] = useState(useSearchParams()?.get("view") ?? "");
  const view = views.find((v) => v.key === key) ?? views[0];

  return (
    <>
      <Hero
        imageStyles={{
          backgroundImage: "url(/banners/desk-group.jpg)",
          backgroundSize: "cover",
        }}
        text="Results"
      />
      <Container component="main" sx={{ mb: 6 }}>
        {views.length ? (
          <>
            <TextField
              fullWidth
              label="View"
              onChange={(event) => setKey(event.target.value)}
              select
              sx={{ mb: 3 }}
              value={view.key}
            >
              {views.map((v) => (
                <MenuItem key={v.key} value={v.key}>
                  {v.label}
                </MenuItem>
              ))}
            </TextField>
            {view.render()}
          </>
        ) : (
          <Typography color="text.secondary">
            {forms || error ? "No results for you to see yet." : "Loading…"}
          </Typography>
        )}
      </Container>
    </>
  );
};
