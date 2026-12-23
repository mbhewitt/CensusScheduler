import {
  Close as CloseIcon,
  PersonRemove as PersonRemoveIcon,
} from "@mui/icons-material";
import {
  Alert,
  Button,
  Checkbox,
  CircularProgress,
  DialogActions,
  DialogContentText,
  FormControlLabel,
  Typography,
} from "@mui/material";
import { useSnackbar } from "notistack";
import { useContext, useEffect, useState } from "react";
import useSWRMutation from "swr/mutation";

import { DialogContainer } from "@/components/general/DialogContainer";
import { SnackbarText } from "@/components/general/SnackbarText";
import {
  CRITICAL_DROP_BLOCKED_TEXT,
  REMOVE_SHIFT_VOLUNTEER_REQ,
} from "@/constants";
import { useIsRemovalBlocked } from "@/hooks/useIsRemovalBlocked";
import { SessionContext } from "@/state/session/context";
import { fetcherTrigger } from "@/utils/fetcher";
import { liveSocket } from "@/utils/liveSocket";

interface IShiftVolunteersDialogRemoveProps {
  handleDialogClose: () => void;
  isDialogOpen: boolean;
  shift: {
    critical: boolean;
    positionName: string;
    timeId: number;
    timePositionId: number;
  };
  volunteer: {
    playaName: string;
    shiftboardId: number;
    worldName: string;
  };
}

const socket = liveSocket();
export const ShiftVolunteersDialogRemove = ({
  handleDialogClose,
  isDialogOpen,
  shift: { critical, positionName, timeId, timePositionId },
  volunteer: { playaName, shiftboardId, worldName },
}: IShiftVolunteersDialogRemoveProps) => {
  // #308 warn-then-allow: dropping a critical position requires an explicit
  // acknowledgment before the Remove button enables. Reset on every open.
  const [isGapAcknowledged, setIsGapAcknowledged] = useState(false);
  useEffect(() => {
    if (isDialogOpen) setIsGapAcknowledged(false);
  }, [isDialogOpen]);

  // fetching, mutation, and revalidation
  // ------------------------------------------------------------
  const { isMutating, trigger } = useSWRMutation(
    `/api/shifts/${timeId}/volunteers`,
    fetcherTrigger
  );

  // other hooks
  // ------------------------------------------------------------
  const { enqueueSnackbar } = useSnackbar();
  const {
    sessionState: { user },
  } = useContext(SessionContext);
  // #404: only your own signup can be locked
  const isBlocked = useIsRemovalBlocked(
    isDialogOpen && user.shiftboardId === shiftboardId ? shiftboardId : null,
    timePositionId
  );

  // logic
  // ------------------------------------------------------------
  const handleVolunteerRemove = async () => {
    try {
      // update database
      await trigger({
        body: { shiftboardId, timePositionId, timeId },
        method: "DELETE",
      });
      // emit event
      socket.emit(REMOVE_SHIFT_VOLUNTEER_REQ, {
        shiftboardId,
        timePositionId,
      });

      enqueueSnackbar(
        <SnackbarText>
          <strong>
            {playaName} &quot;{worldName}&quot;
          </strong>{" "}
          for <strong>{positionName}</strong> has been removed
        </SnackbarText>,
        {
          variant: "success",
        }
      );
      handleDialogClose();
    } catch (error) {
      if (error instanceof Error) {
        enqueueSnackbar(
          <SnackbarText>
            <strong>{error.message}</strong>
          </SnackbarText>,
          {
            persist: true,
            variant: "error",
          }
        );
      }

      throw error;
    }
  };

  // render
  // ------------------------------------------------------------
  return (
    <DialogContainer
      handleDialogClose={handleDialogClose}
      isDialogOpen={isDialogOpen}
      text="Remove volunteer"
    >
      <DialogContentText sx={{ display: isBlocked ? "none" : undefined }}>
        <Typography component="span">
          Are you sure you want to remove{" "}
          <strong>
            {playaName} &quot;{worldName}&quot;
          </strong>{" "}
          for <strong>{positionName}</strong>?
        </Typography>
      </DialogContentText>
      {isBlocked && (
        <Alert severity="warning">{CRITICAL_DROP_BLOCKED_TEXT}</Alert>
      )}
      {critical && !isBlocked && (
        <Alert severity="warning" sx={{ mt: 2 }}>
          <strong>{positionName}</strong> is a critical position — removing this
          volunteer leaves a gap that must be refilled. The Census volunteer
          coordinators will be notified.
          <FormControlLabel
            control={
              <Checkbox
                checked={isGapAcknowledged}
                onChange={(event) => setIsGapAcknowledged(event.target.checked)}
              />
            }
            label="I understand this leaves a critical position unfilled"
            sx={{ display: "flex", mt: 1 }}
          />
        </Alert>
      )}
      <DialogActions>
        <Button
          disabled={isMutating}
          startIcon={<CloseIcon />}
          onClick={handleDialogClose}
          type="button"
          variant="outlined"
        >
          Cancel
        </Button>
        {!isBlocked && (
          <Button
            disabled={isMutating || (critical && !isGapAcknowledged)}
            onClick={handleVolunteerRemove}
            startIcon={
              isMutating ? <CircularProgress size="1rem" /> : <PersonRemoveIcon />
            }
            type="submit"
            variant="contained"
          >
            Remove volunteer
          </Button>
        )}
      </DialogActions>
    </DialogContainer>
  );
};
