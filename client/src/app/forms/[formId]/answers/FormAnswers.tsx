"use client";

import {
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  Container,
  LinearProgress,
  MenuItem,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TableSortLabel,
  TextField,
  Typography,
} from "@mui/material";
import Link from "next/link";
import { useSnackbar } from "notistack";
import { useContext, useMemo, useState } from "react";
import useSWR from "swr";

import { ErrorPage } from "@/components/general/ErrorPage";
import { Loading } from "@/components/general/Loading";
import { SnackbarText } from "@/components/general/SnackbarText";
import { useConfirm } from "@/components/general/useConfirm";
import { Hero } from "@/components/layout/Hero";
import type { IResRoleRowItem } from "@/components/types/roles";
import {
  choicesOf,
  type FormAnswers as Answers,
  type IForm,
  type IFormDecision,
  OTHER,
} from "@/lib/forms";
import { DeveloperModeContext } from "@/state/developer-mode/context";
import { SessionContext } from "@/state/session/context";
import { checkIsFormEditor } from "@/utils/checkIsRoleExist";
import { fetcherGet, fetcherTrigger } from "@/utils/fetcher";

interface IResponse {
  answers: Answers;
  decisions: Record<string, string>;
  score: number;
  playaName: string;
  shiftboardId: number;
  submittedAt: string;
  worldName: string;
}

const show = (a: Answers[string] | undefined) =>
  Array.isArray(a) ? a.join("; ") : (a ?? "");
// does answer a count for choice c? ranking: c ranked first; OTHER: any "Other: …"
const matches = (
  type: string | undefined,
  a: Answers[string] | undefined,
  c: string
) => {
  const hit = (x: string) => (c === OTHER ? x.startsWith(OTHER) : x === c);
  if (type === "ranking") return Array.isArray(a) && a.length > 0 && hit(a[0]);
  return Array.isArray(a) ? a.some(hit) : typeof a === "string" && hit(a);
};
const csvCell = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;

// /forms/[formId]/answers (#844), SuperAdmin / FormEditor: per-question totals, every answer,
// a CSV, and "Add role" for the people ticked (always a person's call, never
// automatic). Filter by an answer to pick, e.g., everyone who said Gate.
// `embedded`: shown inside /results (#940 R9), which has its own header
export const FormAnswers = ({
  embedded = false,
  formId,
}: {
  embedded?: boolean;
  formId: number;
}) => {
  // #940 R1: a form's results roles only read; deciding, adding roles and
  // the involvement score stay with FormEditors
  const {
    developerModeState: { accountType },
  } = useContext(DeveloperModeContext);
  const {
    sessionState: {
      user: { roleList },
    },
  } = useContext(SessionContext);
  const isEditor = checkIsFormEditor(accountType, roleList);
  const { data: formData, error: formError } = useSWR<{ form: IForm }>(
    `/api/forms/${formId}`,
    fetcherGet
  );
  const {
    data: rows,
    error: rowsError,
    mutate: mutateRows,
  } = useSWR<IResponse[]>(`/api/forms/${formId}/responses`, fetcherGet);
  const { data: roles } = useSWR<IResRoleRowItem[]>("/api/roles", fetcherGet);
  const { enqueueSnackbar } = useSnackbar();
  const [filter, setFilter] = useState({ answer: "", questionId: "" });
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [roleId, setRoleId] = useState("");
  // "key|value" — value "" = undecided
  const [decidedFilter, setDecidedFilter] = useState("");
  const [byScore, setByScore] = useState(false);
  const { confirm, confirmDialog } = useConfirm();

  const form = formData?.form;
  const shown = useMemo(
    () =>
      (rows ?? [])
        .filter((r) => {
          if (decidedFilter) {
            const [key, value] = decidedFilter.split("|");
            if ((r.decisions[key] ?? "") !== value) return false;
          }
          if (!filter.questionId || !filter.answer) return true;
          const q = form?.questions.find((x) => x.id === filter.questionId);
          return matches(q?.type, r.answers[filter.questionId], filter.answer);
        })
        .sort((a, b) => (byScore ? b.score - a.score : 0)),
    [byScore, decidedFilter, form, rows, filter]
  );

  if (formError || rowsError) return <ErrorPage />;
  if (!form || !rows) return <Loading />;

  const answerable = form.questions.filter((q) => q.type !== "info");
  const name = (r: IResponse) =>
    r.playaName || r.worldName || `#${r.shiftboardId}`;
  const filterQ = form.questions.find((q) => q.id === filter.questionId);

  const downloadCsv = () => {
    const head = [
      "shiftboard_id",
      "playa_name",
      "world_name",
      "submitted_at",
      ...(isEditor ? ["score"] : []),
      ...form.decisions.map((d) => d.label),
      ...answerable.map((q) => q.label),
    ];
    const lines = [
      head,
      ...shown.map((r) => [
        r.shiftboardId,
        r.playaName,
        r.worldName,
        r.submittedAt,
        ...(isEditor ? [r.score] : []),
        ...form.decisions.map(
          (d) =>
            d.options.find((o) => o.value === r.decisions[d.key])?.label ?? ""
        ),
        ...answerable.map((q) => show(r.answers[q.id])),
      ]),
    ];
    const url = URL.createObjectURL(
      new Blob([lines.map((l) => l.map(csvCell).join(",")).join("\n")], {
        type: "text/csv",
      })
    );
    Object.assign(document.createElement("a"), {
      download: `${form.slug}-${form.year}-answers.csv`,
      href: url,
    }).click();
    URL.revokeObjectURL(url);
  };

  const roleName = (id: number) =>
    roles?.find((r) => r.id === id)?.name ?? `#${id}`;

  const decide = async (
    r: IResponse,
    decision: IFormDecision,
    value: string | null
  ) => {
    const { key, label } = decision;
    try {
      const { emailed } = await fetcherTrigger(
        `/api/forms/${formId}/decisions`,
        {
          arg: {
            body: { key, shiftboardId: r.shiftboardId, value },
            method: "PUT",
          },
        }
      );
      await mutateRows();
      enqueueSnackbar(
        <SnackbarText>
          {label} for <strong>{name(r)}</strong> saved
          {emailed && "; they will be emailed"}
        </SnackbarText>,
        { variant: "success" }
      );
    } catch (err) {
      enqueueSnackbar(<SnackbarText>{(err as Error).message}</SnackbarText>, {
        variant: "error",
      });
    }
  };

  // UX-05: a choice that emails someone or changes their roles asks first
  const askDecision = (
    r: IResponse,
    decision: IFormDecision,
    value: string | null
  ) => {
    const option = decision.options.find((o) => o.value === value);
    // what the server takes away: every other choice's role, if they hold it
    const removed = decision.options
      .map((o) => o.roleId)
      .filter((id): id is number => !!id && id !== option?.roleId);
    if (!option?.email && !option?.roleId && !removed.length)
      return decide(r, decision, value);
    confirm({
      body: (
        <>
          Set {decision.label} for <strong>{name(r)}</strong> to{" "}
          <strong>{option?.label ?? "Undecided"}</strong>?
          <ul>
            {option?.email && (
              <li>They are emailed about it, if they haven&apos;t been yet.</li>
            )}
            {option?.roleId && (
              <li>
                They get the <strong>{roleName(option.roleId)}</strong> role, and
                an invitation to any open form for that role.
              </li>
            )}
            {removed.length > 0 && (
              <li>
                Removed, if they have it:{" "}
                <strong>
                  {[...new Set(removed)].map(roleName).join(", ")}
                </strong>
              </li>
            )}
          </ul>
          {option?.email && "An email can't be unsent."}
        </>
      ),
      confirmLabel: option?.email ? "Save and email them" : "Save decision",
      onConfirm: () => decide(r, decision, value),
      title: "Change decision",
    });
  };

  const addRole = async () => {
    const role = roles?.find((r) => r.id === Number(roleId));
    if (!role) return;
    let done = 0;
    for (const shiftboardId of picked) {
      try {
        await fetcherTrigger(`/api/roles/${role.id}/volunteers`, {
          arg: { body: { shiftboardId }, method: "POST" },
        });
        done += 1;
      } catch (err) {
        enqueueSnackbar(<SnackbarText>{(err as Error).message}</SnackbarText>, {
          variant: "error",
        });
      }
    }
    enqueueSnackbar(
      <SnackbarText>
        <strong>{role.name}</strong> added to {done} of {picked.size}
      </SnackbarText>,
      { variant: done === picked.size ? "success" : "warning" }
    );
    setPicked(new Set());
  };

  return (
    <>
      {!embedded && (
        <Hero
          imageStyles={{
            backgroundImage: "url(/banners/desk-group.jpg)",
            backgroundSize: "cover",
          }}
          text={`Answers: ${form.title}`}
        />
      )}
      <Container
        component={embedded ? "div" : "main"}
        disableGutters={embedded}
        sx={{ mb: 6 }}
      >
        <Typography sx={{ mb: 2 }}>
          {rows.length} {rows.length === 1 ? "person has" : "people have"}{" "}
          answered. <Link href={`/forms/${formId}`}>See the form</Link>
        </Typography>

        {form.decisions.map((d) => (
          <Card key={d.key} sx={{ mb: 2 }}>
            <CardContent>
              <Typography sx={{ mb: 1 }} variant="subtitle1">
                Decision: {d.label}
              </Typography>
              <Stack direction="row" flexWrap="wrap" gap={3}>
                {[
                  ...d.options,
                  { capacity: null, label: "Undecided", value: "" },
                ].map((o) => {
                  const n = rows.filter(
                    (r) => (r.decisions[d.key] ?? "") === o.value
                  ).length;
                  const over = o.capacity != null && n > o.capacity;
                  return (
                    <Typography
                      color={over ? "error" : undefined}
                      key={o.value}
                    >
                      {o.label}: <strong>{n}</strong>
                      {o.capacity != null && ` of ${o.capacity}`}
                    </Typography>
                  );
                })}
              </Stack>
            </CardContent>
          </Card>
        ))}

        {form.questions.map((q) => {
          const choices = choicesOf(q);
          if (!choices) return null;
          const counts = [...choices, ...(q.other ? [OTHER] : [])].map((c) => ({
            c: c === OTHER ? "Other" : c,
            n: rows.filter((r) => matches(q.type, r.answers[q.id], c)).length,
          }));
          return (
            <Card key={q.id} sx={{ mb: 2 }} variant="outlined">
              <CardContent>
                <Typography
                  sx={{ mb: 1, whiteSpace: "pre-line" }}
                  variant="subtitle1"
                >
                  {q.label}
                  {q.type === "ranking" && " (ranked first)"}
                </Typography>
                {counts.map(({ c, n }) => (
                  <Box key={c} sx={{ mb: 1 }}>
                    <Stack direction="row" justifyContent="space-between">
                      <Typography variant="body2">{c}</Typography>
                      <Typography variant="body2">
                        {n}
                        {rows.length
                          ? ` (${Math.round((100 * n) / rows.length)}%)`
                          : ""}
                      </Typography>
                    </Stack>
                    <LinearProgress
                      value={rows.length ? (100 * n) / rows.length : 0}
                      variant="determinate"
                    />
                  </Box>
                ))}
              </CardContent>
            </Card>
          );
        })}

        <Stack direction={{ xs: "column", md: "row" }} gap={2} sx={{ my: 3 }}>
          <TextField
            label="Show people who answered"
            onChange={(e) =>
              setFilter({ answer: "", questionId: e.target.value })
            }
            select
            size="small"
            sx={{ minWidth: 240 }}
            value={filter.questionId}
          >
            <MenuItem value="">Everyone</MenuItem>
            {form.questions
              .filter((q) => choicesOf(q))
              .map((q) => (
                <MenuItem key={q.id} value={q.id}>
                  {q.label}
                </MenuItem>
              ))}
          </TextField>
          {filterQ && (
            <TextField
              label="with"
              onChange={(e) => setFilter({ ...filter, answer: e.target.value })}
              select
              size="small"
              sx={{ minWidth: 160 }}
              value={filter.answer}
            >
              {[...choicesOf(filterQ)!, ...(filterQ.other ? [OTHER] : [])].map(
                (c) => (
                  <MenuItem key={c} value={c}>
                    {c === OTHER ? "Other" : c}
                    {filterQ.type === "ranking" && " (ranked first)"}
                  </MenuItem>
                )
              )}
            </TextField>
          )}
          {form.decisions.length > 0 && (
            <TextField
              label="Decision"
              onChange={(e) => setDecidedFilter(e.target.value)}
              select
              size="small"
              sx={{ minWidth: 200 }}
              value={decidedFilter}
            >
              <MenuItem value="">Any</MenuItem>
              {form.decisions.flatMap((d) =>
                [...d.options, { label: "Undecided", value: "" }].map((o) => (
                  <MenuItem
                    key={`${d.key}|${o.value}`}
                    value={`${d.key}|${o.value}`}
                  >
                    {d.label}: {o.label}
                  </MenuItem>
                ))
              )}
            </TextField>
          )}
          <Button onClick={downloadCsv}>Download CSV ({shown.length})</Button>
        </Stack>

        {isEditor && (
          <Stack direction={{ xs: "column", sm: "row" }} gap={2} sx={{ mb: 2 }}>
            <TextField
              label="Role"
              onChange={(e) => setRoleId(e.target.value)}
              select
              size="small"
              sx={{ minWidth: 220 }}
              value={roleId}
            >
              {(roles ?? []).map((r) => (
                <MenuItem key={r.id} value={String(r.id)}>
                  {r.name}
                </MenuItem>
              ))}
            </TextField>
            <Button
              disabled={!roleId || !picked.size}
              onClick={() =>
                confirm({
                  body: (
                    <>
                      Give the <strong>{roleName(Number(roleId))}</strong> role
                      to {picked.size}{" "}
                      {picked.size === 1 ? "person" : "people"}? If an open form
                      is for people with this role, they are emailed an
                      invitation to fill it in.
                    </>
                  ),
                  confirmLabel: "Add role",
                  onConfirm: addRole,
                  title: "Add role",
                })
              }
              variant="contained"
            >
              Add role to {picked.size} ticked
            </Button>
          </Stack>
        )}

        <Box sx={{ overflowX: "auto" }}>
          <Table size="small">
            <TableHead>
              <TableRow>
                {isEditor && (
                  <TableCell padding="checkbox">
                    <Checkbox
                      checked={
                        shown.length > 0 &&
                        shown.every((r) => picked.has(r.shiftboardId))
                      }
                      inputProps={{ "aria-label": "Tick everyone shown" }}
                      onChange={(e) =>
                        setPicked(
                          new Set(
                            e.target.checked
                              ? shown.map((r) => r.shiftboardId)
                              : []
                          )
                        )
                      }
                    />
                  </TableCell>
                )}
                <TableCell>Volunteer</TableCell>
                {isEditor && (
                  <TableCell sortDirection={byScore ? "desc" : false}>
                    <TableSortLabel
                      active={byScore}
                      direction="desc"
                      onClick={() => setByScore(!byScore)}
                    >
                      Score
                    </TableSortLabel>
                  </TableCell>
                )}
                {form.decisions.map((d) => (
                  <TableCell key={d.key}>{d.label}</TableCell>
                ))}
                {answerable.map((q) => (
                  <TableCell key={q.id}>{q.label}</TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {shown.map((r) => (
                <TableRow key={r.shiftboardId}>
                  {isEditor && (
                    <TableCell padding="checkbox">
                      <Checkbox
                        checked={picked.has(r.shiftboardId)}
                        inputProps={{ "aria-label": `Tick ${name(r)}` }}
                        onChange={(e) => {
                          const next = new Set(picked);
                          if (e.target.checked) next.add(r.shiftboardId);
                          else next.delete(r.shiftboardId);
                          setPicked(next);
                        }}
                      />
                    </TableCell>
                  )}
                  <TableCell>
                    <Link href={`/volunteers/${r.shiftboardId}/account`}>
                      {name(r)}
                    </Link>
                  </TableCell>
                  {isEditor && <TableCell>{r.score}</TableCell>}
                  {form.decisions.map((d) => (
                    <TableCell key={d.key}>
                      <TextField
                        disabled={!isEditor}
                        inputProps={{
                          "aria-label": `${d.label} for ${name(r)}`,
                        }}
                        onChange={(e) =>
                          askDecision(r, d, e.target.value || null)
                        }
                        select
                        size="small"
                        sx={{ minWidth: 140 }}
                        value={r.decisions[d.key] ?? ""}
                      >
                        <MenuItem value="">Undecided</MenuItem>
                        {d.options.map((o) => (
                          <MenuItem key={o.value} value={o.value}>
                            {o.label}
                          </MenuItem>
                        ))}
                      </TextField>
                    </TableCell>
                  ))}
                  {answerable.map((q) => (
                    <TableCell key={q.id}>{show(r.answers[q.id])}</TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Box>
        {confirmDialog}
      </Container>
    </>
  );
};
