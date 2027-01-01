"use client";

import {
  ArrowDownward as ArrowDownwardIcon,
  ArrowUpward as ArrowUpwardIcon,
  Delete as DeleteIcon,
} from "@mui/icons-material";
import {
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  Container,
  FormControlLabel,
  IconButton,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import Link from "next/link";
import { useSnackbar } from "notistack";
import { useEffect, useState } from "react";
import useSWR from "swr";

import { DecisionsEditor } from "@/app/forms/[formId]/edit/DecisionsEditor";
import { DescriptionField } from "@/components/content/DescriptionField";
import { ErrorPage } from "@/components/general/ErrorPage";
import { Loading } from "@/components/general/Loading";
import { SnackbarText } from "@/components/general/SnackbarText";
import { Hero } from "@/components/layout/Hero";
import type { IResRoleRowItem } from "@/components/types/roles";
import { DraftBanner } from "@/components/drafts/DraftBanner";
import {
  choicesOf,
  type IForm,
  type IFormQuestion,
  QUESTION_TYPES,
  type QuestionType,
} from "@/lib/forms";
import { DRAFT_SAVED, fetcherGet, fetcherTrigger } from "@/utils/fetcher";

const newId = () => `q${Date.now().toString(36)}`;
const toInput = (v: string | null) =>
  v ? v.slice(0, 16).replace(" ", "T") : "";

// /forms/[formId]/edit (#844), SuperAdmin / FormEditor (the API enforces it):
// the form's text, questions, dates, who it's for, and status. Draft → the form editors review it via Preview → Publish.
export const FormEdit = ({ formId }: { formId: number }) => {
  const { data, error, mutate } = useSWR<{ form: IForm }>(
    `/api/forms/${formId}`,
    fetcherGet
  );
  const { data: roles } = useSWR<IResRoleRowItem[]>("/api/roles", fetcherGet);
  const { enqueueSnackbar } = useSnackbar();
  const [form, setForm] = useState<IForm | null>(null);
  useEffect(() => {
    if (data) setForm(data.form);
  }, [data]);

  if (error) return <ErrorPage />;
  if (!form) return <Loading />;

  const setQ = (i: number, patch: Partial<IFormQuestion>) =>
    setForm({
      ...form,
      questions: form.questions.map((q, j) =>
        j === i ? { ...q, ...patch } : q
      ),
    });
  const move = (i: number, by: number) => {
    const qs = [...form.questions];
    [qs[i], qs[i + by]] = [qs[i + by], qs[i]];
    setForm({ ...form, questions: qs });
  };
  const bodyOf = (f: IForm, status: IForm["status"]) => ({
    closesAt: f.closesAt || null,
    decisions: f.decisions,
    grantRoleId: f.grantRoleId,
    hiddenRoleIds: f.hiddenRoleIds,
    intro: f.intro,
    inviteRoleIds: f.inviteRoleIds,
    opensAt: f.opensAt || null,
    questions: f.questions,
    resultsRoleIds: f.resultsRoleIds,
    status,
    title: f.title,
  });
  // #907: a live (published) form's edits save as a draft to publish from
  // Drafts; taking it back to draft is the status alone, and a draft form
  // isn't live, so it saves directly
  const isLive = data?.form.status === "published";
  const save = async (status = form.status) => {
    try {
      await fetcherTrigger(`/api/forms/${formId}`, {
        arg:
          isLive && status === "draft"
            ? { body: { status }, method: "PATCH" }
            : {
                body: bodyOf(form, status),
                ...(isLive && {
                  draft: {
                    before: bodyOf(data.form, status),
                    label: `Form "${data.form.title}"`,
                  },
                }),
                method: "PATCH",
              },
      });
      await mutate();
      enqueueSnackbar(
        <SnackbarText>
          {status === "published" && form.status === "draft"
            ? "Published"
            : isLive && status === "published"
              ? `Form ${DRAFT_SAVED}`
              : "Saved"}
        </SnackbarText>,
        { variant: "success" }
      );
    } catch (err) {
      enqueueSnackbar(<SnackbarText>{(err as Error).message}</SnackbarText>, {
        persist: true,
        variant: "error",
      });
    }
  };

  return (
    <>
      <Hero
        imageStyles={{
          backgroundImage: "url(/banners/desk-group.jpg)",
          backgroundSize: "cover",
        }}
        text={`Edit: ${form.title}`}
      />
      <Container component="main" maxWidth="md" sx={{ mb: 6 }}>
        <DraftBanner prefix={`/api/forms/${formId}`} />
        <Stack gap={2} sx={{ mb: 3 }}>
          <TextField
            label="Title"
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            value={form.title}
          />
          <DescriptionField
            label="Introduction (shown above the questions)"
            onChange={(intro) => setForm({ ...form, intro })}
            value={form.intro}
          />
          <Stack direction={{ xs: "column", sm: "row" }} gap={2}>
            <TextField
              helperText="Pacific time. Blank = open as soon as it's published."
              InputLabelProps={{ shrink: true }}
              label="Opens"
              onChange={(e) => setForm({ ...form, opensAt: e.target.value })}
              type="datetime-local"
              value={toInput(form.opensAt)}
            />
            <TextField
              helperText="Pacific time. Blank = stays open."
              InputLabelProps={{ shrink: true }}
              label="Closes"
              onChange={(e) => setForm({ ...form, closesAt: e.target.value })}
              type="datetime-local"
              value={toInput(form.closesAt)}
            />
          </Stack>
          <Stack direction={{ xs: "column", sm: "row" }} gap={2}>
            {(
              [
                [
                  "inviteRoleIds",
                  "Only for roles",
                  "Blank = everyone. Invite people by giving them any of these roles; they get the invite email.",
                ],
                [
                  "hiddenRoleIds",
                  "Hidden from roles",
                  "e.g. NoCamping: anyone with one of these never sees it, even if invited.",
                ],
                [
                  "resultsRoleIds",
                  "Who sees results",
                  "Form editors always do. Add roles (e.g. DriverVC) who should see the answers too.",
                ],
              ] as const
            ).map(([key, label, help]) => (
              <TextField
                fullWidth
                helperText={help}
                key={key}
                label={label}
                onChange={(e) =>
                  setForm({
                    ...form,
                    [key]: (e.target.value as unknown as number[]).map(Number),
                  })
                }
                select
                SelectProps={{
                  multiple: true,
                  renderValue: (ids) =>
                    (ids as number[])
                      .map((id) => roles?.find((r) => r.id === id)?.name ?? id)
                      .join(", "),
                }}
                value={form[key]}
              >
                {(roles ?? []).map((r) => (
                  <MenuItem key={r.id} value={r.id}>
                    {r.name}
                  </MenuItem>
                ))}
              </TextField>
            ))}
          </Stack>
          <TextField
            helperText="Everyone who submits the form gets this role, with no review. Only an Admin can change this. Keep a form that gives Signed Behavioral Standards open through the event, because tablets ask people to sign it."
            label="Gives this role"
            onChange={(e) =>
              setForm({ ...form, grantRoleId: Number(e.target.value) || null })
            }
            select
            value={form.grantRoleId ?? ""}
          >
            <MenuItem value="">None</MenuItem>
            {(roles ?? []).map((r) => (
              <MenuItem key={r.id} value={r.id}>
                {r.name}
              </MenuItem>
            ))}
          </TextField>
        </Stack>

        {form.questions.map((q, i) => (
          <Card key={q.id} sx={{ mb: 2 }} variant="outlined">
            <CardContent>
              <Stack gap={2}>
                <Stack direction="row" gap={1}>
                  <TextField
                    fullWidth
                    label={`Question ${i + 1}`}
                    onChange={(e) => setQ(i, { label: e.target.value })}
                    value={q.label}
                  />
                  <TextField
                    label="Type"
                    onChange={(e) =>
                      setQ(i, { type: e.target.value as QuestionType })
                    }
                    select
                    sx={{ minWidth: 150 }}
                    value={q.type}
                  >
                    {Object.entries(QUESTION_TYPES).map(([k, v]) => (
                      <MenuItem key={k} value={k}>
                        {v}
                      </MenuItem>
                    ))}
                  </TextField>
                </Stack>
                <TextField
                  label={q.type === "info" ? "Text" : "Help text (optional)"}
                  minRows={q.type === "info" ? 3 : undefined}
                  multiline={q.type === "info"}
                  onChange={(e) => setQ(i, { help: e.target.value })}
                  size="small"
                  value={q.help ?? ""}
                />
                {(q.type === "choice" ||
                  q.type === "checkboxes" ||
                  q.type === "ranking") && (
                  <TextField
                    helperText={
                      q.type === "checkboxes"
                        ? 'One choice per line. For an "I agree" box, write one choice and mark the question required.'
                        : "One choice per line"
                    }
                    label="Choices"
                    minRows={3}
                    multiline
                    onChange={(e) =>
                      setQ(i, { options: e.target.value.split("\n") })
                    }
                    value={(q.options ?? []).join("\n")}
                  />
                )}
                {i > 0 && (
                  <TextField
                    label="Only show if…"
                    onChange={(e) => {
                      const [id, ...rest] = e.target.value.split("|");
                      setQ(i, {
                        showIf: id ? { equals: rest.join("|"), id } : undefined,
                      });
                    }}
                    select
                    size="small"
                    value={q.showIf ? `${q.showIf.id}|${q.showIf.equals}` : ""}
                  >
                    <MenuItem value="">Always show</MenuItem>
                    {form.questions.slice(0, i).flatMap((p) =>
                      (choicesOf(p) ?? []).map((c) => (
                        <MenuItem key={`${p.id}|${c}`} value={`${p.id}|${c}`}>
                          {p.label} → {c}
                        </MenuItem>
                      ))
                    )}
                  </TextField>
                )}
                <TextField
                  helperText="Anyone with one of these roles won't see this question, or any question that depends on its answer. Example: NoCamping."
                  label="Hidden from roles"
                  onChange={(e) => {
                    const ids = (e.target.value as unknown as number[]).map(
                      Number
                    );
                    setQ(i, { hiddenRoleIds: ids.length ? ids : undefined });
                  }}
                  select
                  SelectProps={{
                    multiple: true,
                    renderValue: (ids) =>
                      (ids as number[])
                        .map(
                          (id) => roles?.find((r) => r.id === id)?.name ?? id
                        )
                        .join(", "),
                  }}
                  size="small"
                  value={q.hiddenRoleIds ?? []}
                >
                  {(roles ?? []).map((r) => (
                    <MenuItem key={r.id} value={r.id}>
                      {r.name}
                    </MenuItem>
                  ))}
                </TextField>
                <Stack alignItems="center" direction="row">
                  <Box sx={{ flexGrow: 1 }}>
                    {q.type !== "info" && (
                      <FormControlLabel
                        control={
                          <Checkbox
                            checked={Boolean(q.required)}
                            onChange={(e) =>
                              setQ(i, { required: e.target.checked })
                            }
                          />
                        }
                        label="Required"
                      />
                    )}
                    {(q.type === "choice" || q.type === "checkboxes") && (
                      <FormControlLabel
                        control={
                          <Checkbox
                            checked={Boolean(q.other)}
                            onChange={(e) =>
                              setQ(i, { other: e.target.checked })
                            }
                          />
                        }
                        label={'Offer "Other: ___"'}
                      />
                    )}
                  </Box>
                  <IconButton
                    aria-label="Move up"
                    disabled={i === 0}
                    onClick={() => move(i, -1)}
                  >
                    <ArrowUpwardIcon />
                  </IconButton>
                  <IconButton
                    aria-label="Move down"
                    disabled={i === form.questions.length - 1}
                    onClick={() => move(i, 1)}
                  >
                    <ArrowDownwardIcon />
                  </IconButton>
                  <IconButton
                    aria-label="Remove question"
                    onClick={() =>
                      setForm({
                        ...form,
                        questions: form.questions.filter((_, j) => j !== i),
                      })
                    }
                  >
                    <DeleteIcon />
                  </IconButton>
                </Stack>
              </Stack>
            </CardContent>
          </Card>
        ))}
        <Button
          onClick={() =>
            setForm({
              ...form,
              questions: [
                ...form.questions,
                { id: newId(), label: "", type: "text" },
              ],
            })
          }
          sx={{ mb: 3 }}
        >
          Add a question
        </Button>

        <DecisionsEditor
          onChange={(decisions) => setForm({ ...form, decisions })}
          roles={roles ?? []}
          value={form.decisions}
        />

        <Typography color="text.secondary" sx={{ mb: 2 }} variant="body2">
          {form.status === "draft"
            ? "Draft: only form editors can see it, from Preview. Publish when leadership has reviewed it."
            : "Published: volunteers see it while it's open. Saved changes wait in Drafts until a form editor publishes them."}
        </Typography>
        <Stack direction="row" gap={2} flexWrap="wrap">
          <Button onClick={() => save()} variant="contained">
            Save
          </Button>
          <Button component={Link} href={`/forms/${formId}`}>
            Preview
          </Button>
          {form.status === "draft" ? (
            <Button
              color="secondary"
              onClick={() => save("published")}
              variant="outlined"
            >
              Publish
            </Button>
          ) : (
            <Button onClick={() => save("draft")} variant="outlined">
              Back to draft
            </Button>
          )}
        </Stack>
      </Container>
    </>
  );
};
