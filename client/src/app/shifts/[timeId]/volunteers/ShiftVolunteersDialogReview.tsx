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
import useSWRMutation from "swr/mutation";

import { DialogContainer } from "@/components/general/DialogContainer";
import { SnackbarText } from "@/components/general/SnackbarText";
import { useReviewDraft } from "@/components/general/useReviewDraft";
import type { IReqReviewValues } from "@/components/types";
import type { IResShiftVolunteerRowItem } from "@/components/types/shifts";
import { legendList, UPDATE_REVIEW_REQ, UPDATE_TYPE_REVIEW } from "@/constants";
import { fetcherTrigger } from "@/utils/fetcher";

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
}: IShiftVolunteersDialogReviewProps) => {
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
    control,
    formState: { errors },
    handleSubmit,
    reset,
    setValue,
    watch,
  } = useForm({
    defaultValues,
    mode: "onBlur",
  });
  // UX-08: typed text is kept server-side for its author until saved or binned
  const draft = useReviewDraft({
    isOpen: isDialogOpen,
    onDiscard: () => reset({ notes, rating: rating ?? 3 }),
    setValue,
    shiftboardId,
    timePositionId,
    watch,
  });

  // side effects
  // ------------------------------------------------------------
  useEffect(() => {
    if (isDialogOpen) {
      reset({
        rating: rating ?? 3, // 3 is default rating value
        notes,
      });
    }
  }, [isDialogOpen, notes, rating, reset]);

  // form submission
  // ------------------------------------------------------------
  const onSubmit: SubmitHandler<IFormValues> = async ({ notes, rating }) => {
    const body: IReqReviewValues = {
      notes,
      rating: rating as number,
      shiftboardId,
      timePositionId,
      updateType: UPDATE_TYPE_REVIEW,
    };

    try {
      // update database
      await trigger({ body, method: "PATCH" });
      draft.forget();
      // emit event
      socket.emit(UPDATE_REVIEW_REQ, {
        shiftboardId,
        timePositionId,
      });

      enqueueSnackbar(
        <SnackbarText>
          <strong>Review</strong> for{" "}
          <strong>
            {playaName} &quot;{worldName}&quot;
          </strong>{" "}
          has been updated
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
      keepsDraft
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
      {/* #940 R5: earlier reviews from this same shift */}
      {pastReviews.length > 0 && (
        <DialogContentText component="div" sx={{ mb: 1 }}>
          <Typography variant="subtitle2">Earlier on this shift</Typography>
          {pastReviews.map((pastReview) => (
            <Typography
              key={`${pastReview.date}-${pastReview.position}`}
              variant="body2"
            >
              {pastReview.date}, {pastReview.position}:{" "}
              {pastReview.rating ? legendList[5 - pastReview.rating] : "—"}
              {pastReview.notes && ` — ${pastReview.notes}`}
            </Typography>
          ))}
        </DialogContentText>
      )}
      {draft.banner}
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
            onClick={() => {
              draft.forget();
              handleDialogClose();
            }}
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
