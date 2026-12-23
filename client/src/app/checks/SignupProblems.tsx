import {
  Box,
  Button,
  Checkbox,
  FormControlLabel,
  Link as MuiLink,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import Link from "next/link";
import { useSnackbar } from "notistack";
import { useState } from "react";

import { SnackbarText } from "@/components/general/SnackbarText";
import type { ISignupProblem } from "lib/checksDb";
import { CHECK_LABELS, CheckRule } from "lib/signupChecks";
import { downloadCsv } from "@/utils/csv";
import { fetcherTrigger } from "@/utils/fetcher";

// #439 / #616: tripped sign-up rules, to reach out about. "Reviewed" hides one
// until what it says changes.
export const SignupProblems = ({
  onSaved,
  problems,
}: {
  onSaved: () => Promise<unknown>;
  problems: ISignupProblem[];
}) => {
  const [rule, setRule] = useState<CheckRule | "">("");
  const [showReviewed, setShowReviewed] = useState(false);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const { enqueueSnackbar } = useSnackbar();

  const shown = problems.filter(
    (p) => (!rule || p.rule === rule) && (showReviewed || !p.reviewed)
  );
  const reviewed = problems.filter((p) => p.reviewed).length;

  const mark = async (p: ISignupProblem, note: string | null) => {
    try {
      await fetcherTrigger("/api/checks", {
        arg: {
          body: {
            note: note ?? "",
            rule: p.rule,
            shiftboardId: p.shiftboardId,
          },
          method: note === null ? "DELETE" : "PUT",
        },
      });
    } catch (e) {
      enqueueSnackbar(<SnackbarText>{(e as Error).message}</SnackbarText>, {
        variant: "error",
      });
    }
    await onSaved();
  };

  const download = () =>
    downloadCsv("sign-up-checks.csv", [
      ["name", "world_name", "email", "problem", "detail", "reviewed", "note"],
      ...shown.map((p) => [
        p.name,
        p.worldName,
        p.email,
        CHECK_LABELS[p.rule],
        p.detail,
        p.reviewed ? "yes" : "",
        p.note,
      ]),
    ]);

  return (
    <Box component="section">
      <Typography component="h2" sx={{ mb: 1 }} variant="h5">
        Sign-up rules tripped
      </Typography>
      <Typography sx={{ mb: 2 }}>
        Things the sign-up screens warn about that got through anyway, or that a
        later change caused. Contact happens outside the app. Marking one
        reviewed hides it until what it says changes.
      </Typography>
      <Stack
        alignItems={{ sm: "center" }}
        direction={{ xs: "column", sm: "row" }}
        flexWrap="wrap"
        justifyContent="space-between"
        sx={{ gap: 1, mb: 1 }}
      >
        <TextField
          label="Problem"
          onChange={(e) => setRule(e.target.value as CheckRule | "")}
          select
          size="small"
          slotProps={{
            select: { displayEmpty: true },
            inputLabel: { shrink: true },
          }}
          sx={{ minWidth: 280 }}
          value={rule}
        >
          <MenuItem value="">All problems</MenuItem>
          {Object.entries(CHECK_LABELS).map(([key, label]) => (
            <MenuItem key={key} value={key}>
              {label}
            </MenuItem>
          ))}
        </TextField>
        <FormControlLabel
          control={
            <Checkbox
              checked={showReviewed}
              onChange={(e) => setShowReviewed(e.target.checked)}
            />
          }
          label={`Show reviewed (${reviewed})`}
        />
        <Button disabled={!shown.length} onClick={download}>
          Download CSV
        </Button>
      </Stack>
      <TableContainer component={Paper}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Name</TableCell>
              <TableCell>Problem</TableCell>
              <TableCell>Review</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {shown.map((p) => {
              const key = `${p.shiftboardId}-${p.rule}`;
              return (
                <TableRow hover key={key}>
                  <TableCell>
                    <MuiLink
                      component={Link}
                      href={`/volunteers/${p.shiftboardId}/info`}
                    >
                      {p.name}
                    </MuiLink>
                  </TableCell>
                  <TableCell>
                    <Box>{CHECK_LABELS[p.rule]}</Box>
                    <Typography color="text.secondary" variant="body2">
                      {p.detail}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    {p.reviewed ? (
                      <Stack alignItems="flex-start">
                        <Typography variant="body2">
                          Reviewed{p.note && `: ${p.note}`}
                        </Typography>
                        <Button onClick={() => mark(p, null)} size="small">
                          Unmark
                        </Button>
                      </Stack>
                    ) : (
                      <Stack
                        alignItems="center"
                        direction="row"
                        flexWrap="wrap"
                        sx={{ gap: 1 }}
                      >
                        <TextField
                          onChange={(e) =>
                            setNotes((n) => ({ ...n, [key]: e.target.value }))
                          }
                          placeholder="Note"
                          size="small"
                          slotProps={{
                            htmlInput: {
                              "aria-label": `Note about ${p.name}`,
                              maxLength: 500,
                            },
                          }}
                          sx={{ minWidth: 160 }}
                          value={notes[key] ?? ""}
                        />
                        <Button
                          onClick={() => mark(p, notes[key] ?? "")}
                          size="small"
                          variant="outlined"
                        >
                          Mark reviewed
                        </Button>
                      </Stack>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
            {!shown.length && (
              <TableRow>
                <TableCell colSpan={3}>Nothing to review.</TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );
};
