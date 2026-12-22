import { ExpandMore as ExpandMoreIcon } from "@mui/icons-material";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Chip,
  Typography,
} from "@mui/material";

import {
  openSpots,
  PositionFacts,
} from "@/app/shifts/[timeId]/volunteers/PositionFacts";
import type {
  IResShiftAddPreflight,
  IResShiftPositionCountItem,
} from "@/components/types/shifts";

// #740 b: one line per position (name, open spots, CSP) to scan and compare;
// tap a line for the details and its sign-up button.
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
  <Box>
    {positionList.map((position) => {
      const check = checkList[position.timePositionId];
      const isMine = myPositionList.includes(position.timePositionId);
      const open = openSpots(position);
      return (
        <Accordion disableGutters key={position.timePositionId}>
          <AccordionSummary expandIcon={<ExpandMoreIcon />}>
            <Box
              sx={{
                alignItems: "center",
                columnGap: 2,
                display: "flex",
                flexWrap: "wrap",
                width: "100%",
              }}
            >
              <Typography sx={{ flex: "1 1 12rem", fontWeight: 700 }}>
                {position.positionName}
              </Typography>
              {isMine ? (
                <Chip color="success" label="Signed up" size="small" />
              ) : (
                Boolean(check?.blockers.length) &&
                open > 0 && (
                  <Chip label="Not available to you" size="small" />
                )
              )}
              <Typography color="text.secondary" variant="body2">
                {open > 0 ? `${open} of ${position.slotsTotal} open` : "Full"} ·
                CSP {position.csp}
              </Typography>
            </Box>
          </AccordionSummary>
          <AccordionDetails>
            <PositionFacts
              check={check}
              isMine={isMine}
              onSignUp={onSignUp}
              position={position}
              signUpLabel={signUpLabel}
            />
          </AccordionDetails>
        </Accordion>
      );
    })}
  </Box>
);
