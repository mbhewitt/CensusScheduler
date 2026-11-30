"use client";

// The top of the 2026 Census random sampling form, "A Census Volunteer Will
// Complete This Section", to circle and write on like the paper one (#911).

import { Box, InputBase } from "@mui/material";
import type { ReactNode } from "react";

import type { FormField, FormFields } from "@/lib/samplingGame";

const PEN = "#1565c0";
const HAND = '"Segoe Print", "Bradley Hand", "Comic Sans MS", cursive';
const INK = "#6b6b6b";
const cell = { border: "1.5px solid #111", textAlign: "center" } as const;

// something you can circle: tap to circle, tap again to clear
const Circle = ({
  children,
  label,
  on,
  onClick,
}: {
  children: ReactNode;
  label: string;
  on: boolean;
  onClick: () => void;
}) => (
  <Box
    aria-label={label}
    aria-pressed={on}
    component="button"
    onClick={onClick}
    sx={{
      background: "none",
      border: `2.5px solid ${on ? PEN : "transparent"}`,
      borderRadius: "50%",
      color: "inherit",
      cursor: "pointer",
      font: "inherit",
      px: 0.75,
      py: 0.25,
    }}
    type="button"
  >
    {children}
  </Box>
);

const Write = ({
  label,
  onChange,
  value,
  width,
}: {
  label: string;
  onChange: (v: number | null) => void;
  value: number | null;
  width: number;
}) => (
  <InputBase
    inputProps={{ "aria-label": label, inputMode: "numeric", maxLength: 4 }}
    onChange={(e) => {
      const v = e.target.value.replace(/\D/g, "");
      onChange(v ? Number(v) : null);
    }}
    sx={{
      "& input": { p: 0, textAlign: "center" },
      borderBottom: "1.5px solid #333",
      color: PEN,
      fontFamily: HAND,
      fontSize: 22,
      fontWeight: 700,
      width,
    }}
    value={value ?? ""}
  />
);

// the calendar as printed: Su–Sa, a week of full days, then the arrival
// days (Sun–Tue) split AM / PM, then Wed–Sat
const CAL_TOP = ["20", "21", "22", "23", "24", "25", "26"];
const CAL_SPLIT = ["27", "28", "29"];
const CAL_LATE = ["30", "31", "1", "2"];

export const PaperForm = ({
  flags = [],
  onChange,
  value: f,
}: {
  flags?: FormField[]; // parts to highlight: they have a problem (Mew 11/30)
  onChange: (f: FormFields) => void;
  value: FormFields;
}) => {
  const hl = (...fields: FormField[]) =>
    fields.some((x) => flags.includes(x))
      ? {
          background: "#fff3e0",
          outline: "3px solid #f57c00",
          outlineOffset: "-3px",
        }
      : {};
  const set = (p: Partial<FormFields>) => onChange({ ...f, ...p });
  const toggle = <K extends keyof FormFields>(
    k: K,
    v: FormFields[K],
    none: FormFields[K]
  ) => set({ [k]: f[k] === v ? none : v } as Partial<FormFields>);
  const day = (d: string, small = false) => (
    <Circle
      label={`Calendar ${d}`}
      on={f.shift === d}
      onClick={() => toggle("shift", d, "")}
    >
      <Box component="span" sx={{ fontSize: small ? 11 : 15, fontWeight: 700 }}>
        {d}
      </Box>
    </Circle>
  );
  return (
    <Box
      sx={{
        background: "#fffdf7",
        border: "2px solid #111",
        boxShadow: "0 2px 8px #0003",
        color: INK,
        fontFamily: '"Open Sans", sans-serif',
        maxWidth: 560,
        mx: "auto",
      }}
    >
      <Box
        sx={{
          background: "#c4c4c4",
          color: "#fff",
          fontSize: { sm: 20, xs: 15 },
          fontWeight: 700,
          py: 0.75,
          textAlign: "center",
        }}
      >
        A Census Volunteer Will Complete This Section
      </Box>
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { sm: "1.25fr 1fr", xs: "1fr" },
        }}
      >
        <Box sx={{ borderRight: { sm: "2px solid #111" } }}>
          <Box
            sx={{
              alignItems: "center",
              borderBottom: "2px solid #111",
              display: "flex",
              flexWrap: "wrap",
              fontSize: 18,
              ...hl("port"),
              fontWeight: 700,
              gap: 0.5,
              justifyContent: "center",
              py: 1,
            }}
          >
            <Circle
              label="Port BxB"
              on={f.port === "BxB"}
              onClick={() => toggle("port", "BxB", "")}
            >
              🚌 BxB
            </Circle>
            |
            <Circle
              label="Port Airport"
              on={f.port === "Airport"}
              onClick={() => toggle("port", "Airport", "")}
            >
              ✈ Airport
            </Circle>
            |
            <Circle
              label="Port Gate"
              on={f.port === "Gate"}
              onClick={() => toggle("port", "Gate", "")}
            >
              🚗 Gate
            </Circle>
          </Box>
          <Box
            component="table"
            sx={{
              borderCollapse: "collapse",
              m: 1,
              ...hl("shift"),
              tableLayout: "fixed",
              width: "calc(100% - 16px)",
              "& td": { ...cell, p: 0 },
            }}
          >
            <tbody>
              <tr>
                {["Su", "M", "Tu", "W", "Th", "F", "Sa"].map((d) => (
                  <Box component="td" key={d} sx={{ fontSize: 14, py: 0.5 }}>
                    {d}
                  </Box>
                ))}
              </tr>
              <tr>
                {CAL_TOP.map((d) => (
                  <td key={d}>{day(d)}</td>
                ))}
              </tr>
              <tr>
                {CAL_SPLIT.map((d) => (
                  <td key={d}>{day(`${d}AM`, true)}</td>
                ))}
                {CAL_LATE.map((d) => (
                  <td key={d} rowSpan={2}>
                    {day(d)}
                  </td>
                ))}
              </tr>
              <tr>
                {CAL_SPLIT.map((d) => (
                  <td key={d}>{day(`${d}PM`, true)}</td>
                ))}
              </tr>
            </tbody>
          </Box>
        </Box>
        <Box
          sx={{
            alignItems: "center",
            borderTop: { sm: "none", xs: "2px solid #111" },
            display: "flex",
            flexDirection: "column",
            fontSize: 17,
            gap: 1,
            justifyContent: "center",
            py: 1.5,
          }}
        >
          <Box sx={{ fontStyle: "italic", fontWeight: 700 }}>For 🚗 or ✈</Box>
          <Box
            sx={{
              alignItems: "baseline",
              display: "flex",
              gap: 1,
              ...hl("number"),
            }}
          >
            Clicker #
            <Write
              label="Clicker number"
              onChange={(v) => set({ number: v })}
              value={f.number}
              width={90}
            />
          </Box>
          <Box sx={hl("mark")}>
            <Circle
              label="Skip"
              on={f.mark === "Skip"}
              onClick={() => toggle("mark", "Skip", "")}
            >
              (Skip)
            </Circle>{" "}
            <Circle
              label="Vehicle Veto"
              on={f.mark === "Vehicle Veto"}
              onClick={() => toggle("mark", "Vehicle Veto", "")}
            >
              (Vehicle Veto)
            </Circle>
          </Box>
          <Box
            sx={{
              alignItems: "baseline",
              display: "flex",
              gap: 1,
              ...hl("person"),
            }}
          >
            Person #
            <Write
              label="Person number"
              onChange={(v) => set({ person: [v, f.person[1]] })}
              value={f.person[0]}
              width={44}
            />
            of
            <Write
              label="Of total"
              onChange={(v) => set({ person: [f.person[0], v] })}
              value={f.person[1]}
              width={44}
            />
          </Box>
          <Box sx={hl("mark")}>
            Veto:{" "}
            <Circle
              label="Veto Adult"
              on={f.mark === "Adult"}
              onClick={() => toggle("mark", "Adult", "")}
            >
              (Adult)
            </Circle>{" "}
            <Circle
              label="Veto Child"
              on={f.mark === "Child"}
              onClick={() => toggle("mark", "Child", "")}
            >
              (Child)
            </Circle>
          </Box>
        </Box>
      </Box>
      <Box
        sx={{
          alignItems: "center",
          borderTop: "2px solid #111",
          display: "flex",
          flexWrap: "wrap",
          fontSize: 17,
          fontWeight: 700,
          gap: 0.25,
          justifyContent: "center",
          py: 1,
          ...hl("lane"),
        }}
      >
        🚗 Lane #:
        {Array.from({ length: 10 }, (_, i) => i + 1).map((l) => (
          <Circle
            key={l}
            label={`Lane ${l}`}
            on={f.lane === l}
            onClick={() => toggle("lane", l, null)}
          >
            {l}
          </Circle>
        ))}
      </Box>
    </Box>
  );
};
