import { Card, CardContent, Grid, Typography } from "@mui/material";

import {
  openSpots,
  PositionFacts,
} from "@/app/shifts/[timeId]/volunteers/PositionFacts";
import type {
  IResShiftAddPreflight,
  IResShiftPositionCountItem,
} from "@/components/types/shifts";

// #740 a: every position on a card, details open, side by side where there is
// room, so people can compare without tapping.
export interface IPositionListProps {
  checkList: Record<number, IResShiftAddPreflight>;
  myPositionList: number[];
  onSignUp: (timePositionId: number) => void;
  positionList: IResShiftPositionCountItem[];
  signUpLabel: string;
}

export const PositionList = ({
  checkList,
  myPositionList,
  onSignUp,
  positionList,
  signUpLabel,
}: IPositionListProps) => (
  <Grid container spacing={2}>
    {positionList.map((position) => (
      <Grid key={position.timePositionId} size={{ xs: 12, sm: 6, lg: 4 }}>
        <Card
          aria-label={position.positionName}
          component="article"
          sx={{ height: "100%" }}
        >
          <CardContent>
            <Typography component="h3" variant="h6" sx={{ fontWeight: 800 }}>
              {position.positionName}
            </Typography>
            <Typography color="text.secondary" sx={{ mb: 1 }} variant="body2">
              {position.slotsFilled} / {position.slotsTotal} filled ·{" "}
              {openSpots(position) > 0 ? `${openSpots(position)} open` : "Full"}{" "}
              · CSP {position.csp}
            </Typography>
            <PositionFacts
              check={checkList[position.timePositionId]}
              isMine={myPositionList.includes(position.timePositionId)}
              onSignUp={onSignUp}
              position={position}
              signUpLabel={signUpLabel}
            />
          </CardContent>
        </Card>
      </Grid>
    ))}
  </Grid>
);
