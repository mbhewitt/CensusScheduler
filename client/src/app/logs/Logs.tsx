"use client";

import {
  Container,
  Stack,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  Typography,
} from "@mui/material";
import { useState } from "react";
import useSWR from "swr";

import { Hero } from "@/components/layout/Hero";
import { fetcherGet } from "@/utils/fetcher";

type Row = Record<string, string | number | null>;

const COLUMNS = {
  access: ["method", "path", "status", "ms", "ip", "user_agent"],
  telemetry: ["kind", "page", "target", "status", "ms", "message"],
};

const pacific = (iso: string) =>
  new Date(iso).toLocaleString("sv-SE", { timeZone: "America/Los_Angeles" });

// Logs (roadmap item 9, Mew 2026-11-29): SuperAdmin only. Access = every
// request, kept 2 months; Telemetry = browser errors and slow responses, kept
// 1 month. Times in Pacific.
export const Logs = () => {
  const [kind, setKind] = useState<"access" | "telemetry">("access");
  const [filters, setFilters] = useState({
    device: "",
    from: "",
    person: "",
    q: "",
    to: "",
  });
  const params = new URLSearchParams({ kind });
  for (const [k, v] of Object.entries(filters)) {
    // datetime-local is the browser's local time; the API wants ISO
    if (v)
      params.set(k, k === "from" || k === "to" ? new Date(v).toISOString() : v);
  }
  const { data, error } = useSWR<Row[]>(`/api/logs?${params}`, fetcherGet);
  const field = (key: keyof typeof filters, label: string, type = "text") => (
    <TextField
      label={label}
      onChange={(e) => setFilters({ ...filters, [key]: e.target.value })}
      size="small"
      slotProps={type === "text" ? {} : { inputLabel: { shrink: true } }}
      type={type}
      value={filters[key]}
    />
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
        <Tabs onChange={(_, v) => setKind(v)} sx={{ mb: 2 }} value={kind}>
          <Tab label="Access" value="access" />
          <Tab label="Telemetry" value="telemetry" />
        </Tabs>
        <Stack direction="row" flexWrap="wrap" gap={1} sx={{ mb: 2 }}>
          {field("from", "From", "datetime-local")}
          {field("to", "To", "datetime-local")}
          {field("person", "Person (id or playa name)")}
          {field("device", "Tablet (e.g. C-07)")}
          {field("q", kind === "access" ? "Path contains" : "Text contains")}
        </Stack>
        {error && (
          <Typography color="error">Could not load the log.</Typography>
        )}
        <Typography color="text.secondary" sx={{ mb: 1 }} variant="body2">
          {data ? `${data.length} rows (newest 500 shown at most)` : "Loading…"}
        </Typography>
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
      </Container>
    </>
  );
};
