"use client";

import {
  ArrowDownward as ArrowDownwardIcon,
  ArrowUpward as ArrowUpwardIcon,
} from "@mui/icons-material";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Container,
  FormControl,
  FormControlLabel,
  FormGroup,
  IconButton,
  List,
  ListItem,
  ListItemText,
  Paper,
  Radio,
  RadioGroup,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { useSnackbar } from "notistack";
import { useEffect, useState } from "react";
import useSWR from "swr";

import { ErrorPage } from "@/components/general/ErrorPage";
import {
  ContentHtml,
  FormattedText,
  renderInline,
} from "@/components/general/FormattedText";
import { Loading } from "@/components/general/Loading";
import { SnackbarText } from "@/components/general/SnackbarText";
import { Hero } from "@/components/layout/Hero";
import {
  choicesOf,
  type FormAnswers,
  type IForm,
  type IFormQuestion,
  isShown,
  OTHER,
} from "@/lib/forms";
import { fetcherGet, fetcherTrigger } from "@/utils/fetcher";

// The label's first line is the question, in bold; lines after it (camping's
// "two options" notes) and the help text are body text. Bare URLs link.
const QuestionText = ({ id, q }: { id: string; q: IFormQuestion }) => {
  const [title, ...rest] = q.label.split("\n");
  const notes = [rest.join("\n"), q.help ?? ""].filter((t) => t.trim());
  return (
    <Box sx={{ mb: q.type === "info" ? 0 : 1.5 }}>
      <Typography
        component="h2"
        id={id}
        sx={{ fontWeight: 600, lineHeight: 1.4 }}
        variant="subtitle1"
      >
        {renderInline(title)}
        {q.required && (
          <Box component="span" sx={{ color: "error.main" }}>
            {" *"}
          </Box>
        )}
      </Typography>
      {notes.map((t) => (
        <Box
          color="text.secondary"
          key={t}
          sx={{ mt: 1, overflowWrap: "anywhere", "& > :last-child": { mb: 0 } }}
        >
          <FormattedText text={t} />
        </Box>
      ))}
    </Box>
  );
};

const Question = ({
  onChange,
  q,
  readOnly,
  value,
}: {
  onChange: (v: string | string[]) => void;
  q: IFormQuestion;
  readOnly?: boolean;
  value: string | string[] | undefined;
}) => {
  const choices = choicesOf(q);
  const labelId = `q-${q.id}`;
  const header = <QuestionText id={labelId} q={q} />;
  if (q.type === "info") return header;
  if (!choices)
    return (
      <>
        {header}
        <TextField
          fullWidth
          inputProps={{ "aria-labelledby": labelId }}
          minRows={q.type === "textarea" ? 3 : undefined}
          multiline={q.type === "textarea"}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Your answer"
          InputProps={{ readOnly }}
          size="small"
          value={value ?? ""}
        />
      </>
    );
  const picked = Array.isArray(value) ? value : [];
  // "Other: ___": the typed text rides in the answer after OTHER
  const otherOf = (v: string | undefined) =>
    v?.startsWith(OTHER) ? v.slice(OTHER.length) : undefined;
  const pickedOther = picked.map(otherOf).find((x) => x !== undefined);
  const single = typeof value === "string" ? value : "";
  const order = picked.length || readOnly ? picked : choices;
  return (
    <FormControl
      aria-labelledby={labelId}
      disabled={readOnly}
      fullWidth
      role="group"
    >
      {header}
      {q.type === "ranking" ? (
        <List dense>
          {order.map((c, i) => (
            <ListItem
              key={c}
              secondaryAction={
                <>
                  <IconButton
                    aria-label={`Move ${c} up`}
                    disabled={readOnly || i === 0}
                    onClick={() => {
                      const next = [...order];
                      [next[i - 1], next[i]] = [next[i], next[i - 1]];
                      onChange(next);
                    }}
                  >
                    <ArrowUpwardIcon />
                  </IconButton>
                  <IconButton
                    aria-label={`Move ${c} down`}
                    disabled={readOnly || i === order.length - 1}
                    onClick={() => {
                      const next = [...order];
                      [next[i + 1], next[i]] = [next[i], next[i + 1]];
                      onChange(next);
                    }}
                  >
                    <ArrowDownwardIcon />
                  </IconButton>
                </>
              }
            >
              <ListItemText primary={`${i + 1}. ${c}`} />
            </ListItem>
          ))}
          {!picked.length && !readOnly && (
            <Button onClick={() => onChange(choices)} size="small">
              Keep this order
            </Button>
          )}
        </List>
      ) : q.type === "checkboxes" ? (
        <FormGroup>
          {choices.map((c) => (
            <FormControlLabel
              control={
                <Checkbox
                  checked={picked.includes(c)}
                  onChange={(e) =>
                    onChange(
                      e.target.checked
                        ? [...picked, c]
                        : picked.filter((x) => x !== c)
                    )
                  }
                />
              }
              key={c}
              label={c}
            />
          ))}
          {q.other && (
            <Stack alignItems="center" direction="row">
              <FormControlLabel
                control={
                  <Checkbox
                    checked={pickedOther !== undefined}
                    onChange={(e) =>
                      onChange(
                        e.target.checked
                          ? [...picked, OTHER]
                          : picked.filter((x) => otherOf(x) === undefined)
                      )
                    }
                  />
                }
                label="Other:"
              />
              <TextField
                inputProps={{ "aria-label": `${q.label}: other`, readOnly }}
                onChange={(e) =>
                  onChange([
                    ...picked.filter((x) => otherOf(x) === undefined),
                    OTHER + e.target.value,
                  ])
                }
                size="small"
                value={pickedOther ?? ""}
                variant="standard"
              />
            </Stack>
          )}
        </FormGroup>
      ) : (
        <RadioGroup
          onChange={(e) => onChange(e.target.value)}
          row={q.type !== "choice"}
          value={otherOf(single) !== undefined ? OTHER : single}
        >
          {choices.map((c) => (
            <FormControlLabel control={<Radio />} key={c} label={c} value={c} />
          ))}
          {q.other && (
            <Stack alignItems="center" direction="row">
              <FormControlLabel
                control={<Radio />}
                label="Other:"
                value={OTHER}
              />
              <TextField
                inputProps={{ "aria-label": `${q.label}: other`, readOnly }}
                onChange={(e) => onChange(OTHER + e.target.value)}
                size="small"
                value={otherOf(single) ?? ""}
                variant="standard"
              />
            </Stack>
          )}
        </RadioGroup>
      )}
    </FormControl>
  );
};

// /forms/[formId] (#844): a volunteer fills in a yearly form. Signed-in only,
// so no identity questions. Answers can be changed until the form closes.
// Form editors can open a draft here to review it; saving is off until it's open.
// forId (from a volunteer's checklist, #1062): that volunteer's answers, read
// only; the API decides who may.
export const FormFill = ({
  forId,
  formId,
}: {
  forId?: string;
  formId: number;
}) => {
  const { data, error, mutate } = useSWR<{
    answers: FormAnswers | null;
    answersFrom?: string;
    form: IForm;
  }>(
    `/api/forms/${formId}${forId ? `?for=${encodeURIComponent(forId)}` : ""}`,
    fetcherGet
  );
  const { enqueueSnackbar } = useSnackbar();
  const [answers, setAnswers] = useState<FormAnswers>({});
  const [isSaving, setIsSaving] = useState(false);
  useEffect(() => {
    if (data?.answers) setAnswers(data.answers);
  }, [data?.answers]);

  if (error) return <ErrorPage />;
  if (!data) return <Loading />;
  const { answersFrom, form } = data;

  const save = async () => {
    setIsSaving(true);
    try {
      await fetcherTrigger(`/api/forms/${formId}`, {
        arg: { body: { answers }, method: "PUT" },
      });
      await mutate();
      enqueueSnackbar(
        <SnackbarText>Thanks, your answers are saved.</SnackbarText>,
        {
          variant: "success",
        }
      );
    } catch (err) {
      enqueueSnackbar(<SnackbarText>{(err as Error).message}</SnackbarText>, {
        variant: "error",
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <>
      <Hero
        imageStyles={{
          backgroundImage: "url(/banners/desk-group.jpg)",
          backgroundSize: "cover",
        }}
        text={form.title}
      />
      <Container component="main" maxWidth="md" sx={{ mb: 6 }}>
        {form.status === "draft" && (
          <Alert severity="info" sx={{ mb: 2 }}>
            Draft preview: volunteers can&apos;t see this yet.
          </Alert>
        )}
        {form.status === "published" && !form.isOpen && (
          <Alert severity="warning" sx={{ mb: 2 }}>
            This form isn&apos;t open right now.
          </Alert>
        )}
        {answersFrom && (
          <Alert severity="info" sx={{ mb: 2 }}>
            Answers from {answersFrom}.{" "}
            {data.answers
              ? "Only they can change them."
              : "They haven't filled this in yet."}
          </Alert>
        )}
        {!answersFrom && data.answers && form.isOpen && (
          <Alert severity="success" sx={{ mb: 2 }}>
            You&apos;ve filled this in. You can change your answers until it
            closes{form.closesAt ? ` (${form.closesAt.slice(0, 10)})` : ""}.
          </Alert>
        )}
        {form.intro && (
          <Paper
            sx={{ borderTop: 6, borderTopColor: "secondary.main", mb: 2, p: 3 }}
            variant="outlined"
          >
            <Typography component="div">
              <ContentHtml html={form.intro} />
            </Typography>
          </Paper>
        )}
        {form.questions
          .filter((q) => isShown(form.questions, answers, q))
          .map((q) => (
            <Paper
              key={q.id}
              sx={{
                ...(q.type === "info" && {
                  borderLeft: 6,
                  borderLeftColor: "secondary.main",
                }),
                mb: 2,
                p: { sm: 3, xs: 2 },
              }}
              variant="outlined"
            >
              <Question
                onChange={(v) => setAnswers({ ...answers, [q.id]: v })}
                q={q}
                readOnly={Boolean(answersFrom)}
                value={answers[q.id]}
              />
            </Paper>
          ))}
        {!answersFrom && (
          <Button
            disabled={!form.isOpen || isSaving}
            onClick={save}
            size="large"
            sx={{ mt: 1 }}
            variant="contained"
          >
            {data.answers ? "Save changes" : "Submit"}
          </Button>
        )}
      </Container>
    </>
  );
};
