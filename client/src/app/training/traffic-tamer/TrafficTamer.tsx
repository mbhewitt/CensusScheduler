"use client";

import { Box, Typography } from "@mui/material";

import { PickOne } from "@/app/training/games/PickOne";
import { PracticeShell } from "@/app/training/games/PracticeShell";
import { RoadScene } from "@/app/training/traffic-tamer/scene";
import { ITEMS } from "@/lib/trafficTamer";

const intro = (
  <>
    <Typography component="h2" sx={{ mb: 1 }} variant="h6">
      Your post, on a Gate shift
    </Typography>
    <RoadScene scene={{}} />
    <Box component="ul">
      <li>
        Traffic Tamers are silent performers. You interact with vehicles, not
        with the people in them.
      </li>
      <li>
        Be highly visible and slow vehicles down, so drivers are ready to talk to
        the samplers.
      </li>
      <li>Stay between the Census Ahead and Census Slow signs, facing Gate.</li>
      <li>
        The Data Beast, the Census vehicle, marks the safe side of the road.
      </li>
    </Box>
  </>
);

export const TrafficTamer = () => (
  <PracticeShell
    doneTitle="You handled every one"
    intro={intro}
    items={ITEMS}
    module="traffic-tamer"
    title="Traffic Tamer practice"
  >
    {(item, onNext) => (
      <PickOne
        ask={item.ask}
        choices={item.choices}
        cite={item.cite}
        hint={item.stage === "Guided" ? item.hint : undefined}
        onNext={onNext}
        picture={(pick) => (
          <RoadScene
            onZone={(zone) =>
              pick(item.choices.findIndex((c) => c.zone === zone))
            }
            scene={item.scene}
          />
        )}
        why={item.why}
      />
    )}
  </PracticeShell>
);
