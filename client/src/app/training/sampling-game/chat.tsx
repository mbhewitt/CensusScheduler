"use client";

// The practice games' chat: lines typed out one at a time, your replies and
// the "why" notes. Used by the sampling game and Special Circumstances.

import { Alert, Box, Button, Stack, Typography } from "@mui/material";
import { useCallback, useEffect, useRef, useState } from "react";

import type { Line, Option } from "@/lib/samplingGame";

export type Msg =
  | { by: number; kind: "npc"; text: string }
  | { kind: "you"; ok: boolean; text: string }
  | { kind: "note"; ok: boolean; text: string };

const TYPE_MS = 750;

export const useChat = () => {
  const [chat, setChat] = useState<Msg[]>([]);
  const [typing, setTyping] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const later = useCallback((ms: number, f: () => void) => {
    timers.current.push(setTimeout(f, ms));
  }, []);
  const clearTimers = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  }, []);
  useEffect(() => clearTimers, [clearTimers]);

  // say lines one after another, as if typed, then carry on; no typing pause
  // for people who ask for reduced motion
  const say = useCallback(
    (lines: Line[], then: () => void) => {
      const pause = window.matchMedia("(prefers-reduced-motion: reduce)")
        .matches
        ? 0
        : TYPE_MS;
      let t = 0;
      lines.forEach((l) => {
        later(t, () => setTyping(true));
        t += pause;
        later(t, () => {
          setTyping(false);
          setChat((c) => [...c, { by: l.by, kind: "npc", text: l.text }]);
        });
      });
      later(t + 50, then);
    },
    [later]
  );

  const note = useCallback(
    (ok: boolean, text: string) =>
      setChat((c) => [...c, { kind: "note", ok, text }]),
    []
  );

  return { chat, clearTimers, later, note, say, setChat, setTyping, typing };
};

export const ChatLog = ({
  chat,
  typing,
  who,
}: {
  chat: Msg[];
  typing: boolean;
  who: (by: number) => { face: string; name: string };
}) => (
  <Stack role="log" spacing={1} sx={{ mb: 1 }}>
    {chat.map((c, i) =>
      c.kind === "note" ? (
        <Alert key={i} severity={c.ok ? "success" : "warning"} sx={{ py: 0 }}>
          {c.text}
        </Alert>
      ) : c.kind === "you" ? (
        <Box key={i} sx={{ alignSelf: "flex-end", maxWidth: "85%" }}>
          <Box
            sx={{
              bgcolor: c.ok ? "#ea008b" : "#f5f5f5",
              borderRadius: "14px 14px 2px 14px",
              color: c.ok ? "#fff" : "#999",
              px: 1.5,
              py: 1,
              textDecoration: c.ok ? "none" : "line-through",
            }}
          >
            {c.text}
          </Box>
        </Box>
      ) : (
        <Stack
          alignItems="flex-end"
          direction="row"
          key={i}
          spacing={1}
          sx={{ maxWidth: "85%" }}
        >
          <Box sx={{ fontSize: 28, lineHeight: 1 }}>{who(c.by).face}</Box>
          <Box>
            <Typography color="text.secondary" variant="caption">
              {who(c.by).name}
            </Typography>
            <Box
              sx={{
                bgcolor: "#f7f2eb",
                border: "1px solid #e5dccd",
                borderRadius: "14px 14px 14px 2px",
                px: 1.5,
                py: 1,
              }}
            >
              {c.text}
            </Box>
          </Box>
        </Stack>
      )
    )}
    {typing && (
      <Typography
        color="text.secondary"
        sx={{ fontSize: 22, letterSpacing: 3, pl: 5 }}
      >
        …
      </Typography>
    )}
  </Stack>
);

export const Replies = ({
  label = "You say…",
  onPick,
  options,
}: {
  label?: string;
  onPick: (o: Option) => void;
  options: Option[];
}) => {
  const box = useRef<HTMLDivElement>(null);
  // picking a reply removes its button: keyboard users land on the next one
  // instead of the top of the page
  useEffect(() => {
    if (document.activeElement === document.body)
      box.current?.querySelector("button")?.focus({ preventScroll: true });
  }, [options]);
  return (
    <Stack ref={box} spacing={1} sx={{ mb: 1 }}>
      <Typography variant="subtitle2">{label}</Typography>
      {options.map((o) => (
        <Button
          key={o.text}
          onClick={() => onPick(o)}
          sx={{
            justifyContent: "flex-start",
            textAlign: "left",
            textTransform: "none",
          }}
          variant="outlined"
        >
          {o.text}
        </Button>
      ))}
    </Stack>
  );
};
