"use client";

import {
  Alert,
  Box,
  Card,
  CardContent,
  Container,
  Grid,
  MenuItem,
  TextField,
  Typography,
} from "@mui/material";
import { useState } from "react";
import useSWR from "swr";

import { ErrorPage } from "@/components/general/ErrorPage";
import { Loading } from "@/components/general/Loading";
import { Hero } from "@/components/layout/Hero";
import type {
  IResShiftTypeCurrent,
  IResShiftTypeRowItem,
} from "@/components/types/shifts/types";
import {
  auditField,
  isRepeated,
  sentences,
  uncovered,
} from "@/lib/descriptionAudit";
import { fetcherGet } from "@/utils/fetcher";

const STATUS = {
  changed: {
    bgcolor: "transparent",
    label: "Worded differently from the reference",
  },
  missing: { bgcolor: "warning.light", label: "Not in the reference" },
  same: { bgcolor: "transparent", label: "Same as the reference" },
} as const;

// one description field, sentence by sentence against the pasted reference
const Field = ({
  reference,
  title,
  value,
}: {
  reference: string;
  title: string;
  value: string | null | undefined;
}) => (
  <Card sx={{ mb: 2 }}>
    <CardContent>
      <Typography component="h3" sx={{ fontWeight: 700, mb: 1 }}>
        {title}
      </Typography>
      {!sentences(value).length && (
        <Typography color="text.secondary">Empty.</Typography>
      )}
      {!reference.trim() &&
        sentences(value).map((text, i) => (
          <Typography key={i} sx={{ mb: 1 }}>
            {text}
          </Typography>
        ))}
      {reference.trim() &&
        auditField(value, reference).map(({ html, status, text }, i) => (
          <Box
            key={i}
            sx={{
              bgcolor: STATUS[status].bgcolor,
              color: status === "missing" ? "warning.contrastText" : "inherit",
              mb: 1,
              px: 0.5,
              "& del": { color: "error.main" },
              "& ins": { bgcolor: "success.light", textDecoration: "none" },
            }}
          >
            {html ? (
              <Typography dangerouslySetInnerHTML={{ __html: html }} />
            ) : (
              <Typography>{text}</Typography>
            )}
            <Typography variant="caption">{STATUS[status].label}</Typography>
          </Box>
        ))}
    </CardContent>
  </Card>
);

// #405: each shift type's three kinds of description side by side, checked
// against text pasted from the official shift descriptions. Nothing pasted
// here is saved or sent anywhere.
export const ShiftDescriptions = () => {
  const [typeId, setTypeId] = useState("");
  const [reference, setReference] = useState("");
  const { data: typeList, error } = useSWR<IResShiftTypeRowItem[]>(
    "/api/shifts/types",
    fetcherGet
  );
  const { data: type, error: typeError } = useSWR<IResShiftTypeCurrent>(
    typeId ? `/api/shifts/types/${typeId}` : null,
    fetcherGet
  );

  if (error || typeError) return <ErrorPage />;
  if (!typeList) return <Loading />;

  const positionList = type?.positionList ?? [];
  // the same note on several shift times is shown once
  const noteList = [
    ...new Set(
      (type?.timeList ?? []).map(({ notes }) => notes?.trim()).filter(Boolean)
    ),
  ] as string[];
  const typeDetails = type?.information.details;
  const repeatedList = positionList.filter(({ details }) =>
    isRepeated(typeDetails, details)
  );
  const missing = reference.trim()
    ? uncovered(
        [
          typeDetails,
          ...positionList.map(({ details }) => details),
          ...noteList,
        ],
        reference
      )
    : [];

  return (
    <>
      <Hero
        imageStyles={{
          backgroundImage: "url(/banners/question-seamless.jpg)",
          backgroundSize: "300px 300px",
        }}
        text="Shift descriptions"
      />
      <Container component="main">
        <Typography sx={{ mb: 2 }}>
          Check one shift type at a time. Choose it, then paste its section of
          the official shift descriptions into the reference box. Struck-through
          words are only in the reference; highlighted words are only in the
          app. Nothing you paste is saved. To change a description, open the
          shift type or the position.
        </Typography>
        <TextField
          fullWidth
          label="Shift type"
          onChange={(event) => setTypeId(event.target.value)}
          select
          sx={{ mb: 2 }}
          value={typeId}
          variant="standard"
        >
          {typeList.map(({ id, name }) => (
            <MenuItem key={id} value={String(id)}>
              {name}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          fullWidth
          label="Reference text"
          maxRows={12}
          minRows={4}
          multiline
          onChange={(event) => setReference(event.target.value)}
          sx={{ mb: 2 }}
          value={reference}
        />
        {typeId && !type && <Loading />}
        {type && (
          <>
            {repeatedList.map(({ name, positionId }) => (
              <Alert key={positionId} severity="warning" sx={{ mb: 2 }}>
                The {name} position description repeats the shift type
                description. The shift type says what the shift is; the position
                says only what that job does.
              </Alert>
            ))}
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, md: 4 }}>
                <Field
                  reference={reference}
                  title="Shift type description"
                  value={typeDetails}
                />
              </Grid>
              <Grid size={{ xs: 12, md: 4 }}>
                {positionList.map(({ details, name, positionId }) => (
                  <Field
                    key={positionId}
                    reference={reference}
                    title={`Position: ${name}`}
                    value={details}
                  />
                ))}
              </Grid>
              <Grid size={{ xs: 12, md: 4 }}>
                {noteList.length ? (
                  noteList.map((note, i) => (
                    <Field
                      key={note}
                      reference={reference}
                      title={`Shift time notes ${i + 1}`}
                      value={note}
                    />
                  ))
                ) : (
                  <Field
                    reference={reference}
                    title="Shift time notes"
                    value=""
                  />
                )}
              </Grid>
            </Grid>
            {reference.trim() && (
              <Card sx={{ mb: 4 }}>
                <CardContent>
                  <Typography component="h3" sx={{ fontWeight: 700, mb: 1 }}>
                    In the reference, not in the app
                  </Typography>
                  {!missing.length && <Typography>Nothing.</Typography>}
                  <ul>
                    {missing.map((text, i) => (
                      <li key={i}>
                        <Typography>{text}</Typography>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            )}
          </>
        )}
      </Container>
    </>
  );
};
