"use client";

import {
  Box,
  Button,
  Container,
  MenuItem,
  Stack,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  Typography,
} from "@mui/material";
import { useSnackbar } from "notistack";
import { useState } from "react";
import useSWR from "swr";

import { Hero } from "@/components/layout/Hero";
import { fetcherGet, fetcherTrigger } from "@/utils/fetcher";

type Row = Record<string, string | number | null>;
type Filters = Record<string, string>;

const COLUMNS = {
  access: ["method", "path", "status", "ms", "ip", "user_agent"],
  telemetry: ["kind", "page", "target", "status", "ms", "message"],
};

const pacific = (iso: string) =>
  new Date(iso).toLocaleString("sv-SE", { timeZone: "America/Los_Angeles" });

// filter inputs → query string; datetime-local is the browser's local time,
// the APIs want ISO
const toParams = (base: Filters, filters: Filters) => {
  const params = new URLSearchParams(base);
  for (const [k, v] of Object.entries(filters)) {
    if (v) {
      params.set(k, k === "from" || k === "to" ? new Date(v).toISOString() : v);
    }
  }
  return params;
};

const FilterBar = ({
  fields,
  filters,
  setFilters,
}: {
  fields: [string, string][];
  filters: Filters;
  setFilters: (f: Filters) => void;
}) => (
  <Stack direction="row" flexWrap="wrap" gap={1} sx={{ mb: 2 }}>
    {[["from", "From"], ["to", "To"], ...fields].map(([key, label]) => (
      <TextField
        key={key}
        label={label}
        onChange={(e) => setFilters({ ...filters, [key]: e.target.value })}
        size="small"
        slotProps={
          key === "from" || key === "to" ? { inputLabel: { shrink: true } } : {}
        }
        type={key === "from" || key === "to" ? "datetime-local" : "text"}
        value={filters[key] ?? ""}
      />
    ))}
  </Stack>
);

// Logs (roadmap item 9, Mew 2026-11-29): SuperAdmin only. Access = every
// request, kept 2 months; Telemetry = browser errors and slow responses, kept
// 1 month; Change history = every version of every versioned row, with
// revert. Times in Pacific.
export const Logs = () => {
  const [kind, setKind] = useState<"access" | "history" | "telemetry">(
    "access"
  );
  return (
    <>
      <Hero
        imageStyles={{
          backgroundImage: "url(/banners/desk-group.jpg)",
          backgroundSize: "cover",
        }}
        text="Logs"
      />
      <Container component="main" sx={{ mb: 6 }}>
        <Tabs
          allowScrollButtonsMobile
          onChange={(_, v) => setKind(v)}
          sx={{ mb: 2 }}
          value={kind}
          variant="scrollable"
        >
          <Tab label="Access" value="access" />
          <Tab label="Telemetry" value="telemetry" />
          <Tab label="Change history" value="history" />
        </Tabs>
        {kind === "history" ? <History /> : <EventLog key={kind} kind={kind} />}
      </Container>
    </>
  );
};

const EventLog = ({ kind }: { kind: "access" | "telemetry" }) => {
  const [filters, setFilters] = useState<Filters>({});
  const { data, error } = useSWR<Row[]>(
    `/api/logs?${toParams({ kind }, filters)}`,
    fetcherGet
  );
  return (
    <>
      <FilterBar
        fields={[
          ["person", "Person (id or playa name)"],
          ["device", "Tablet (e.g. C-07)"],
          ["q", kind === "access" ? "Path contains" : "Text contains"],
        ]}
        filters={filters}
        setFilters={setFilters}
      />
      {error && <Typography color="error">Could not load the log.</Typography>}
      <Typography color="text.secondary" sx={{ mb: 1 }} variant="body2">
        {data ? `${data.length} rows (newest 500 at most)` : "Loading…"}
      </Typography>
      <TableContainer>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>When (Pacific)</TableCell>
              <TableCell>Who</TableCell>
              <TableCell>Tablet</TableCell>
              {COLUMNS[kind].map((c) => (
                <TableCell key={c}>{c}</TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {data?.map((r) => (
              <TableRow key={r.id}>
                <TableCell sx={{ whiteSpace: "nowrap" }}>
                  {pacific(String(r.at))}
                </TableCell>
                <TableCell>
                  {r.playaName ?? (r.shiftboardId ? `#${r.shiftboardId}` : "—")}
                </TableCell>
                <TableCell>{r.device ?? "—"}</TableCell>
                {COLUMNS[kind].map((c) => (
                  <TableCell key={c} sx={{ wordBreak: "break-word" }}>
                    {r[c] ?? ""}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </>
  );
};

interface IVersion {
  at: string;
  by: string;
  changes: { after: string | null; before: string | null; col: string }[];
  created: boolean;
  deleted: boolean;
  device: string | null;
  key: Record<string, string | number>;
  savedAt: string;
}

// Change history (#620, item 9; Mew: revert = the old values saved as a NEW
// version, history is never rewound).
const History = () => {
  const { enqueueSnackbar } = useSnackbar();
  const [table, setTable] = useState("op_volunteer_shifts");
  const [filters, setFilters] = useState<Filters>({});
  const { data: tables } = useSWR<string[]>("/api/history", fetcherGet);
  const { data, error, mutate } = useSWR<IVersion[]>(
    `/api/history?${toParams({ table }, filters)}`,
    fetcherGet
  );
  const keyText = (key: IVersion["key"]) =>
    Object.entries(key)
      .map(([k, v]) => `${k} ${v}`)
      .join(", ");

  const revert = async (v: IVersion) => {
    if (
      !window.confirm(
        `Revert ${table} (${keyText(v.key)}) to how it was saved ${pacific(v.savedAt)}? This saves those values as a new version.`
      )
    ) {
      return;
    }
    try {
      await fetcherTrigger("/api/history", {
        arg: { body: { at: v.at, key: v.key, table }, method: "POST" },
      });
      enqueueSnackbar("Reverted. The old values are now the newest version.", {
        variant: "success",
      });
      mutate();
    } catch (err) {
      enqueueSnackbar(`Revert failed: ${(err as Error).message}`, {
        variant: "error",
      });
    }
  };

  return (
    <>
      <Stack direction="row" flexWrap="wrap" gap={1} sx={{ mb: 1 }}>
        <TextField
          label="Table"
          onChange={(e) => setTable(e.target.value)}
          select
          size="small"
          sx={{ minWidth: 240 }}
          value={tables?.includes(table) ? table : ""}
        >
          {tables?.map((t) => (
            <MenuItem key={t} value={t}>
              {t}
            </MenuItem>
          ))}
        </TextField>
      </Stack>
      <FilterBar
        fields={[
          ["person", "Changed by (id or playa name)"],
          ["key", "Row id contains"],
        ]}
        filters={filters}
        setFilters={setFilters}
      />
      {error && (
        <Typography color="error">Could not load the history.</Typography>
      )}
      <Typography color="text.secondary" sx={{ mb: 1 }} variant="body2">
        {data ? `${data.length} versions (newest 200 at most)` : "Loading…"}
      </Typography>
      <TableContainer>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Saved (Pacific)</TableCell>
              <TableCell>By</TableCell>
              <TableCell>Tablet</TableCell>
              <TableCell>Row</TableCell>
              <TableCell>What changed</TableCell>
              <TableCell />
            </TableRow>
          </TableHead>
          <TableBody>
            {data?.map((v) => (
              <TableRow key={`${keyText(v.key)}@${v.at}`}>
                <TableCell sx={{ whiteSpace: "nowrap" }}>
                  {pacific(v.savedAt)}
                </TableCell>
                <TableCell>{v.by}</TableCell>
                <TableCell>{v.device ?? "—"}</TableCell>
                <TableCell>{keyText(v.key)}</TableCell>
                <TableCell sx={{ wordBreak: "break-word" }}>
                  {v.created && (
                    <Typography variant="caption">created </Typography>
                  )}
                  {v.deleted && (
                    <Typography color="error" variant="caption">
                      deleted after this version{" "}
                    </Typography>
                  )}
                  {v.changes.map((d) => (
                    <Box key={d.col}>
                      <b>{d.col}</b>:{" "}
                      {d.before !== null && (
                        <Box
                          component="del"
                          sx={{ bgcolor: "#fde2e1", color: "#8b1a14" }}
                        >
                          {d.before}
                        </Box>
                      )}
                      {d.before !== null && " → "}
                      <Box
                        component="ins"
                        sx={{
                          bgcolor: "#dff3e0",
                          color: "#1d5c2a",
                          textDecoration: "none",
                        }}
                      >
                        {d.after ?? "(empty)"}
                      </Box>
                    </Box>
                  ))}
                </TableCell>
                <TableCell>
                  <Button onClick={() => revert(v)} size="small">
                    Revert to this
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </>
  );
};
