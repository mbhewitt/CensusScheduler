"use client";

import {
  Alert,
  AlertTitle,
  Box,
  Button,
  Typography,
} from "@mui/material";
import { useEffect, useRef, useState } from "react";

import { BeastPicture } from "@/app/training/databeast/art";
import { PickOne } from "@/app/training/games/PickOne";
import { PracticeShell } from "@/app/training/games/PracticeShell";
import type { Part } from "@/lib/databeast";
import { PARTS, TOUR } from "@/lib/databeastTour";

// look around first: every part has to be opened before moving on
const Look = ({ onNext }: { onNext: (right: boolean) => void }) => {
  const [seen, setSeen] = useState<Part[]>([]);
  const [open, setOpen] = useState<Part | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const part = PARTS.find((p) => p.part === open);

  useEffect(() => heading.current?.focus(), []);

  return (
    <>
      <Typography
        component="h2"
        ref={heading}
        sx={{ mb: 1, outline: "none" }}
        tabIndex={-1}
        variant="h6"
      >
        Tap each part of the DataBeast to find out what it is
      </Typography>
      <BeastPicture
        onTap={(p) => {
          setOpen(p);
          if (!seen.includes(p)) setSeen([...seen, p]);
        }}
        spots={PARTS.map((p) => ({
          label: p.seen,
          mark: seen.includes(p.part)
            ? { color: "#2e7d32", text: "Seen" }
            : undefined,
          part: p.part,
        }))}
      />
      <Typography color="text.secondary" sx={{ my: 1 }} variant="body2">
        {seen.length} of {PARTS.length} parts
      </Typography>
      <Box aria-live="polite" sx={{ mb: 2 }}>
        {part && (
          <Alert severity="info">
            <AlertTitle>{part.name}</AlertTitle>
            {part.text}
          </Alert>
        )}
      </Box>
      <Button
        disabled={seen.length < PARTS.length}
        onClick={() => onNext(true)}
        variant="contained"
      >
        Next
      </Button>
    </>
  );
};

const intro = (
  <>
    <Typography component="h2" sx={{ mb: 1 }} variant="h6">
      Meet the DataBeast
    </Typography>
    <BeastPicture />
    <Typography sx={{ my: 1 }}>
      The DataBeast is the Census vehicle that takes teams out on shift. Have a
      look around it, then try a few questions about boarding and riding safely.
      About three minutes.
    </Typography>
  </>
);

export const DataBeastTour = () => (
  <PracticeShell
    doneTitle="You know your way around the DataBeast"
    intro={intro}
    items={TOUR}
    module="databeast-tour"
    title="DataBeast walk-through"
  >
    {(item, onNext) => {
      if (item.kind === "look") return <Look onNext={onNext} />;
      if (item.kind === "pick") return <PickOne {...item} onNext={onNext} />;
      const parts = item.options.map((o) => PARTS.find((p) => p.part === o)!);
      return (
        <PickOne
          ask={item.ask}
          choices={parts.map((p) => ({
            ok: p.part === item.answer,
            text: p.name,
          }))}
          cite={item.cite}
          onNext={onNext}
          picture={(pick) => (
            <BeastPicture
              onTap={(tapped) => pick(item.options.indexOf(tapped))}
              spots={parts.map((p) => ({ label: p.seen, part: p.part }))}
            />
          )}
          why={item.why}
        />
      );
    }}
  </PracticeShell>
);
