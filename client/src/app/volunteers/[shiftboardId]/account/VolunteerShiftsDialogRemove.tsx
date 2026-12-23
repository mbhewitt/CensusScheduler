import {
  Close as CloseIcon,
  EventBusy as EventBusyIcon,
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
import { useEffect, useState } from "react";
import { useSWRConfig } from "swr";
import useSWRMutation from "swr/mutation";

import { DialogContainer } from "@/components/general/DialogContainer";
import { SnackbarText } from "@/components/general/SnackbarText";
import {
  CRITICAL_DROP_BLOCKED_TEXT,
  REMOVE_SHIFT_VOLUNTEER_REQ,
} from "@/constants";
import { useIsRemovalBlocked } from "@/hooks/useIsRemovalBlocked";
import { fetcherTrigger } from "@/utils/fetcher";
import { formatDateName, formatTime } from "@/utils/formatDateTime";
import { liveSocket } from "@/utils/liveSocket";

interface IVolunteerShiftsDialogRemoveProps {
  handleDialogClose: () => void;
  isDialogOpen: boolean;
  shift: {
    critical: boolean;
    date: string;
    dateName: string;
    endTime: string;
    positionName: string;
    startTime: string;
    timePositionId: number;
  };
  volunteer: {
    shiftboardId: number;
  };
}

const socket = liveSocket();
export const VolunteerShiftsDialogRemove = ({
  handleDialogClose,
  isDialogOpen,
  shift: {
    critical,
    date,
    dateName,
    endTime,
    positionName,
    startTime,
    timePositionId,
  },
  volunteer: { shiftboardId },
}: IVolunteerShiftsDialogRemoveProps) => {
  // #308 warn-then-allow: dropping a critical position requires an explicit
  // acknowledgment before the Remove button enables. Reset on every open.
  const [isGapAcknowledged, setIsGapAcknowledged] = useState(false);
  useEffect(() => {
    if (isDialogOpen) setIsGapAcknowledged(false);
  }, [isDialogOpen]);

  // fetching, mutation, and revalidation
  // ------------------------------------------------------------
  const { isMutating, trigger } = useSWRMutation(
    `/api/volunteers/${shiftboardId}/shifts`,
    fetcherTrigger
  );
  const { mutate } = useSWRConfig();

  // other hooks
  // ------------------------------------------------------------
  const { enqueueSnackbar } = useSnackbar();
  const isBlocked = useIsRemovalBlocked(shiftboardId, timePositionId); // #404

  // logic
  // ------------------------------------------------------------
  const handleVolunteerRemove = async () => {
    try {
      // update database
      await trigger({
        body: { shiftboardId, timePositionId },
        method: "DELETE",
      });
      // emit event
      socket.emit(REMOVE_SHIFT_VOLUNTEER_REQ, {
        shiftboardId,
        timePositionId,
      });
      // the open-shift list's slot counts include this signup — revalidate it
      // so the agenda doesn't render the dropped shift with a stale count
      mutate("/api/shifts");
      mutate("/api/shifts?filter=all");

      enqueueSnackbar(
        <SnackbarText>
          <strong>{formatDateName(date, dateName)}</strong> at{" "}
          <strong>{formatTime(startTime, endTime)}</strong> for{" "}
          <strong>{positionName}</strong> has been removed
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
      text="Remove volunteer shift"
    >
      <DialogContentText sx={{ display: isBlocked ? "none" : undefined }}>
        <Typography component="span">
          Are you sure you want to remove{" "}
          <strong>{formatDateName(date, dateName)}</strong> at{" "}
          <strong>{formatTime(startTime, endTime)}</strong> for{" "}
          <strong>{positionName}</strong>?
        </Typography>
      </DialogContentText>
      {isBlocked && (
        <Alert severity="warning">{CRITICAL_DROP_BLOCKED_TEXT}</Alert>
      )}
      {critical && !isBlocked && (
        <Alert severity="warning" sx={{ mt: 2 }}>
          <strong>{positionName}</strong> is a critical position — removing this
          shift leaves a gap that must be refilled. The Census volunteer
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
              isMutating ? <CircularProgress size="1rem" /> : <EventBusyIcon />
            }
            type="submit"
            variant="contained"
          >
            Remove shift
          </Button>
        )}
      </DialogActions>
    </DialogContainer>
  );
};
