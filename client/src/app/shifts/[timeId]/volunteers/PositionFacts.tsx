import { PersonAddAlt1 as PersonAddAlt1Icon } from "@mui/icons-material";
import { Box, Button, Chip, Typography } from "@mui/material";

import { FormattedText } from "@/components/general/FormattedText";
import type {
  IResShiftAddPreflight,
  IResShiftPositionCountItem,
} from "@/components/types/shifts";
import { friendlyRole } from "@/utils/friendlyRole";

// #740: what someone needs to know to pick a position, before the sign-up
// flow. "check" is the server's answer (preflight = checkShiftAdd) for this
// viewer, so the card and the dialog can't disagree.
export interface IPositionChoiceProps {
  check?: IResShiftAddPreflight;
  isMine: boolean;
  onSignUp: (timePositionId: number) => void;
  position: IResShiftPositionCountItem;
  // "" = no button for this viewer
  signUpLabel: string;
}

export const openSpots = ({
  slotsFilled,
  slotsTotal,
}: IResShiftPositionCountItem) => Math.max(0, slotsTotal - slotsFilled);

export const PositionFacts = ({
  check,
  isMine,
  onSignUp,
  position,
  signUpLabel,
}: IPositionChoiceProps) => {
  const {
    maxPerVolunteer,
    minScheduledCsp,
    positionDetails,
    prerequisiteId,
    roleRequiredName,
    timePositionId,
  } = position;
  const blockers = isMine ? [] : (check?.blockers ?? []);
  const warnings = isMine ? [] : (check?.warnings ?? []);
  const requirements = [
    // the server's blocker already says it when they lack the role
    roleRequiredName &&
      !blockers.some(({ code }) => code === "role-required") &&
      `Requires the ${friendlyRole(roleRequiredName)} role`,
    prerequisiteId !== 0 && "Requires training before the shift",
    minScheduledCsp !== null &&
      `Requires at least ${minScheduledCsp} CSP already on your schedule`,
    maxPerVolunteer !== null && `Limit of ${maxPerVolunteer} per volunteer`,
  ].filter((line): line is string => Boolean(line));

  return (
    <Box>
      {requirements.map((line) => (
        <Typography key={line} sx={{ fontWeight: 600 }} variant="body2">
          {line}
        </Typography>
      ))}
      {blockers.map(({ message }) => (
        <Typography color="error.main" key={message} variant="body2">
          {message}
        </Typography>
      ))}
      {warnings.map((message) => (
        <Typography color="warning.main" key={message} variant="body2">
          {message}
        </Typography>
      ))}
      {positionDetails?.trim() && (
        <Box sx={{ color: "text.secondary", mt: 1 }}>
          <FormattedText text={positionDetails} />
        </Box>
      )}
      {isMine ? (
        <Chip
          color="success"
          label="✓ You're signed up"
          size="small"
          sx={{ mt: 1 }}
          variant="outlined"
        />
      ) : (
        signUpLabel && (
          <Button
            disabled={blockers.length > 0}
            fullWidth
            onClick={() => onSignUp(timePositionId)}
            startIcon={<PersonAddAlt1Icon />}
            sx={{ mt: 1.5 }}
            variant="contained"
          >
            {signUpLabel}
          </Button>
        )
      )}
    </Box>
  );
};
