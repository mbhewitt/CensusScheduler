"use client";

import {
  Alert,
  AlertTitle,
  Box,
  Button,
  ButtonBase,
  Typography,
} from "@mui/material";
import { useEffect, useRef, useState } from "react";

import { PracticeShell } from "@/app/training/games/PracticeShell";
import { SpotArt } from "@/app/training/safety-scene/art";
import { CITE, type SafetyScene as Scene, SCENES } from "@/lib/safetyScene";

// The picture is a grid of buttons: tap what looks unsafe, then say you're done
const Picture = ({
  onNext,
  scene,
}: {
  onNext: (right: boolean) => void;
  scene: Scene;
}) => {
  const [tapped, setTapped] = useState<number[]>([]);
  const [finished, setFinished] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const last = scene.spots[tapped[tapped.length - 1]];
  const found = tapped.filter((i) => scene.spots[i].hazard).length;
  const hazards = scene.spots.filter((s) => s.hazard).length;
  const right = found === hazards && tapped.length === hazards;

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
        {scene.ask}
      </Typography>
      <Box
        sx={{
          background: "#2f2f2f",
          display: "grid",
          gap: "3px",
          gridTemplateColumns: "1fr 1fr",
          p: "3px",
        }}
      >
        {scene.spots.map((spot, i) => {
          const picked = tapped.includes(i);
          const missed = finished && spot.hazard && !picked;
          const mark = picked
            ? spot.hazard
              ? "Unsafe"
              : "Fine"
            : missed
              ? "Missed"
              : "";
          const color = mark === "Fine" ? "#2e7d32" : "#c62828";
          return (
            <ButtonBase
              aria-label={mark ? `${spot.look}. ${mark}` : spot.look}
              aria-pressed={picked}
              data-spot={spot.art}
              focusRipple
              key={spot.art}
              onClick={() => {
                if (!finished && !picked) setTapped([...tapped, i]);
              }}
              sx={{
                display: "block",
                position: "relative",
                "&.Mui-focusVisible": {
                  outline: "4px solid #ea008b",
                  zIndex: 1,
                },
              }}
            >
              <SpotArt art={spot.art} dust={scene.dust} night={scene.night} />
              {mark && (
                <Box
                  aria-hidden
                  sx={{
                    border: `4px ${missed ? "dashed" : "solid"} ${color}`,
                    inset: 0,
                    position: "absolute",
                  }}
                >
                  <Typography
                    component="span"
                    sx={{
                      background: color,
                      bottom: 0,
                      color: "#fff",
                      fontWeight: 700,
                      position: "absolute",
                      px: 0.75,
                      right: 0,
                    }}
                    variant="body2"
                  >
                    {mark}
                  </Typography>
                </Box>
              )}
            </ButtonBase>
          );
        })}
      </Box>
      {!finished ? (
        <>
          <Box aria-live="polite" sx={{ minHeight: 24, my: 1 }}>
            {last && (
              <Alert severity={last.hazard ? "success" : "info"}>
                <AlertTitle>
                  {last.hazard ? "Unsafe, well spotted" : "That one is fine"}
                </AlertTitle>
                {last.why}
              </Alert>
            )}
          </Box>
          <Button onClick={() => setFinished(true)} variant="contained">
            I&apos;ve found them all
          </Button>
        </>
      ) : (
        <Box sx={{ mt: 2 }}>
          <Alert role="status" severity={right ? "success" : "warning"}>
            <AlertTitle>
              {right
                ? "All found"
                : `You found ${found} of ${hazards} unsafe things`}
            </AlertTitle>
            <Box component="ul" sx={{ pl: 2 }}>
              {scene.spots.map(
                (s) =>
                  s.hazard && (
                    <li key={s.art}>
                      <strong>{s.topic}.</strong> {s.why}
                    </li>
                  )
              )}
            </Box>
            <Typography component="p" variant="caption">
              {CITE}
              {!right && ". This scene comes back later."}
            </Typography>
          </Alert>
          <Button
            autoFocus
            onClick={() => onNext(right)}
            sx={{ mt: 2 }}
            variant="contained"
          >
            Next
          </Button>
        </Box>
      )}
    </>
  );
};

const intro = (
  <>
    <Typography component="h2" sx={{ mb: 1 }} variant="h6">
      Spot what is unsafe on the sampling line
    </Typography>
    <Box sx={{ border: "4px solid #c62828", maxWidth: 320 }}>
      <SpotArt art="stopped" />
    </Box>
    <Typography sx={{ my: 1 }}>
      For example: this volunteer is standing in the middle of the lane with a
      car coming. Stay to the sides of your lane, out of the flow of traffic.
    </Typography>
  </>
);

export const SafetyScene = () => (
  <PracticeShell
    doneTitle="You know what to watch for"
    intro={intro}
    items={SCENES.map((s) => ({ ...s, cite: CITE }))}
    module="safety-scene"
    title="Safety scene practice"
  >
    {(scene, onNext) => <Picture onNext={onNext} scene={scene} />}
  </PracticeShell>
);
