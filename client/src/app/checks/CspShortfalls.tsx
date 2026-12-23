import {
  Box,
  Button,
  Link as MuiLink,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import Link from "next/link";
import { useState } from "react";

import type { CspStanding } from "lib/cspDb";
import { downloadCsv } from "@/utils/csv";

// #774: who is short on the CSP they owe. "Signed up" = their current shifts
// do not add up; "Earned" = they have not yet been checked in for enough.
export const CspShortfalls = ({ people }: { people: CspStanding[] }) => {
  const [by, setBy] = useState<"signed" | "earned">("signed");
  const short = people.filter((p) => p[by] < p.required);

  const download = () =>
    downloadCsv(`csp-short-${by}.csv`, [
      [
        "name",
        "world_name",
        "owes",
        "why",
        "signed_up",
        "earned",
        "no_show",
        "withdrawn",
      ],
      ...short.map((p) => [
        p.name,
        p.worldName,
        p.required,
        p.why.join("; "),
        p.signed,
        p.earned,
        p.noShow,
        p.withdrawn,
      ]),
    ]);

  return (
    <Box component="section" sx={{ mb: 4 }}>
      <Typography component="h2" sx={{ mb: 1 }} variant="h5">
        Census Shift Points owed
      </Typography>
      <Typography sx={{ mb: 2 }}>
        People with a camp or ticket role, or a Census SAP, who are short of the
        points it asks for. Staff only appear for camping. This is for reaching
        out: nothing happens to anyone automatically. No-show is points from
        shifts that ended without a check-in; withdrawn is points from shifts
        they were removed from. Points from a canceled shift still count.
      </Typography>
      <Stack
        alignItems="center"
        direction="row"
        flexWrap="wrap"
        justifyContent="space-between"
        sx={{ gap: 1, mb: 1 }}
      >
        <ToggleButtonGroup
          aria-label="Short on"
          exclusive
          onChange={(_, value) => value && setBy(value)}
          size="small"
          value={by}
        >
          <ToggleButton value="signed">Short on sign-ups</ToggleButton>
          <ToggleButton value="earned">Not yet earned</ToggleButton>
        </ToggleButtonGroup>
        <Typography>
          {short.length} {short.length === 1 ? "person" : "people"}
        </Typography>
        <Button disabled={!short.length} onClick={download}>
          Download CSV
        </Button>
      </Stack>
      <TableContainer component={Paper}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Name</TableCell>
              <TableCell>Why they owe</TableCell>
              <TableCell align="right">Owes</TableCell>
              <TableCell align="right">Signed up</TableCell>
              <TableCell align="right">Earned</TableCell>
              <TableCell align="right">No-show</TableCell>
              <TableCell align="right">Withdrawn</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {short.map((p) => (
              <TableRow hover key={p.shiftboardId}>
                <TableCell>
                  <MuiLink
                    component={Link}
                    href={`/volunteers/${p.shiftboardId}/info`}
                  >
                    {p.name}
                  </MuiLink>
                </TableCell>
                <TableCell>{p.why.join(", ")}</TableCell>
                <TableCell align="right">{p.required}</TableCell>
                <TableCell align="right">{p.signed}</TableCell>
                <TableCell align="right">{p.earned}</TableCell>
                <TableCell align="right">{p.noShow}</TableCell>
                <TableCell align="right">{p.withdrawn}</TableCell>
              </TableRow>
            ))}
            {!short.length && (
              <TableRow>
                <TableCell colSpan={7}>Nobody is short.</TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );
};
