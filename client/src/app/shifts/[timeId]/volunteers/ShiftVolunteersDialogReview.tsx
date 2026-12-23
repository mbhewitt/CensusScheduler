import {
  Close as CloseIcon,
  RateReview as RateReviewIcon,
} from "@mui/icons-material";
import {
  Button,
  CircularProgress,
  DialogActions,
  DialogContentText,
  FormControlLabel,
  FormLabel,
  Grid,
  Radio,
  RadioGroup,
  TextField,
  Typography,
} from "@mui/material";
import { useSnackbar } from "notistack";
import { useEffect } from "react";
import { Controller, SubmitHandler, useForm } from "react-hook-form";
import { io } from "socket.io-client";
import { useSWRConfig } from "swr";

import { PastReviews } from "@/app/shifts/[timeId]/volunteers/PastReviews";
import { DialogContainer } from "@/components/general/DialogContainer";
import { SnackbarText } from "@/components/general/SnackbarText";
import { WrittenBy } from "@/components/general/WrittenBy";
import type { IAuthored, IReqReviewValues } from "@/components/types";
import type { IResShiftVolunteerRowItem } from "@/components/types/shifts";
import { legendList, UPDATE_REVIEW_REQ, UPDATE_TYPE_REVIEW } from "@/constants";
import { getOutbox, send } from "@/utils/outbox";

interface IFormValues {
  notes: string;
  rating: null | number;
}
interface IShiftVolunteersDialogReviewProps {
  handleDialogClose: () => void;
  isDialogOpen: boolean;
  pastReviews: IResShiftVolunteerRowItem["pastReviews"];
  shift: {
    positionName: string;
    timeId: number;
    timePositionId: number;
  };
  volunteer: {
    notes: string;
    playaName: string;
    rating: null | number;
    shiftboardId: number;
    worldName: string;
  };
  written: IAuthored | null;
}

const socket = io();
const defaultValues: IFormValues = {
  notes: "",
  rating: null,
};
export const ShiftVolunteersDialogReview = ({
  handleDialogClose,
  isDialogOpen,
  pastReviews,
  shift: { positionName, timeId, timePositionId },
  volunteer: { notes, playaName, rating, shiftboardId, worldName },
  written,
}: IShiftVolunteersDialogReviewProps) => {
  // fetching, mutation, and revalidation
  // ------------------------------------------------------------
  const url = `/api/shifts/${timeId}/volunteers`;
  const { mutate } = useSWRConfig();
  // one unsent review per person and shift: saving again rewrites it
  const entryId = `review-${shiftboardId}-${timePositionId}`;
  const unsent = () =>
    getOutbox().entries.find((e) => e.id === entryId)?.body as
      | IReqReviewValues
      | undefined;

  // other hooks
  // ------------------------------------------------------------
  const { enqueueSnackbar } = useSnackbar();
  const {
    control,
    formState: { errors, isSubmitting: isMutating },
    handleSubmit,
    reset,
  } = useForm({
    defaultValues,
    mode: "onBlur",
  });

  // side effects
  // ------------------------------------------------------------
  useEffect(() => {
    if (isDialogOpen) {
      const waiting = unsent();
      reset({
        rating: waiting?.rating ?? rating ?? 3, // 3 is default rating value
        notes: waiting?.notes ?? notes,
      });
    }
    // unsent is read once, when the dialog opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDialogOpen, notes, rating, reset]);

  // form submission
  // ------------------------------------------------------------
  const saved = notes;
  const savedRating = rating;
  const onSubmit: SubmitHandler<IFormValues> = async ({ notes, rating }) => {
    const body: IReqReviewValues = {
      base: unsent()?.base ?? { notes: saved, rating: savedRating },
      notes,
      rating: rating as number,
      shiftboardId,
      timePositionId,
      updateType: UPDATE_TYPE_REVIEW,
    };

    try {
      // update database, or keep it on this tablet until there is a connection
      const result = await send({
        body,
        id: entryId,
        label: "review",
        method: "PATCH",
        url,
      });
      if (result === "sent") {
        await mutate(url);
        // emit event
        socket.emit(UPDATE_REVIEW_REQ, {
          shiftboardId,
          timePositionId,
        });
      }

      enqueueSnackbar(
        <SnackbarText>
          <strong>Review</strong> for{" "}
          <strong>
            {playaName} &quot;{worldName}&quot;
          </strong>{" "}
          {result === "sent"
            ? "has been updated"
            : "is saved on this tablet, not sent yet"}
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
      text="Update review"
    >
      <DialogContentText sx={{ mb: 1 }}>
        <Typography component="span">
          <strong>
            {playaName} &quot;{worldName}&quot;
          </strong>{" "}
          for <strong>{positionName}</strong>
        </Typography>
      </DialogContentText>
      {pastReviews.length > 0 && (
        <DialogContentText component="div" sx={{ mb: 1 }}>
          <PastReviews pastReviews={pastReviews} />
        </DialogContentText>
      )}
      {(Boolean(rating) || Boolean(notes)) && <WrittenBy written={written} />}
      <form autoComplete="off" onSubmit={handleSubmit(onSubmit)}>
        <Grid container spacing={2}>
          <Grid size={6}>
            <FormLabel>Rating</FormLabel>
            <Controller
              control={control}
              name="rating"
              render={({ field }) => (
                <RadioGroup {...field}>
                  {legendList.map((legendItem, index) => (
                    <FormControlLabel
                      control={<Radio color="secondary" />}
                      label={legendItem}
                      key={legendItem}
                      value={5 - index}
                    />
                  ))}
                </RadioGroup>
              )}
            />
          </Grid>
          <Grid size={12}>
            <Controller
              control={control}
              name="notes"
              render={({ field }) => (
                <TextField
                  {...field}
                  error={Boolean(errors.notes)}
                  fullWidth
                  helperText={errors.notes?.message}
                  label="Notes"
                  multiline
                  variant="standard"
                />
              )}
            />
          </Grid>
        </Grid>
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
          <Button
            disabled={isMutating}
            startIcon={
              isMutating ? <CircularProgress size="1rem" /> : <RateReviewIcon />
            }
            type="submit"
            variant="contained"
          >
            Update review
          </Button>
        </DialogActions>
      </form>
    </DialogContainer>
  );
};
