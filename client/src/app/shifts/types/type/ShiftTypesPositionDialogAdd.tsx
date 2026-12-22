import {
  Close as CloseIcon,
  GroupAdd as GroupAddIcon,
} from "@mui/icons-material";
import {
  Box,
  Button,
  Checkbox,
  DialogActions,
  DialogContentText,
  FormControl,
  FormControlLabel,
  FormGroup,
  FormHelperText,
  Grid,
  InputLabel,
  MenuItem,
  Select,
  TextField,
  Typography,
} from "@mui/material";
import { useFieldHelp } from "@/components/content/useFieldHelp";
import { useEffect } from "react";
import {
  Control,
  Controller,
  FieldErrors,
  UseFormGetValues,
  UseFormSetError,
  UseFormSetValue,
} from "react-hook-form";

import { IFormValues, IPositionAddValues } from "@/app/shifts/types/type";
import { DialogContainer } from "@/components/general/DialogContainer";
import { FormattedText } from "@/components/general/FormattedText";
import type { IResShiftTypePositionItem } from "@/components/types/shifts/types";

interface IShiftTypesPositionDialogAddProps {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  control: Control<IFormValues, any>;
  errors: FieldErrors<IFormValues>;
  getValues: UseFormGetValues<IFormValues>;
  handleDialogClose: () => void;
  handlePositionAdd: (position: IPositionAddValues) => void;
  isDialogOpen: boolean;
  positionItem: IPositionAddValues;
  positionListDefaults: IResShiftTypePositionItem[];
  setError: UseFormSetError<IFormValues>;
  setValue: UseFormSetValue<IFormValues>;
}

export const ShiftTypesPositionDialogAdd = ({
  control,
  errors,
  getValues,
  handleDialogClose,
  handlePositionAdd,
  isDialogOpen,
  positionItem,
  positionListDefaults,
  setError,
  setValue,
}: IShiftTypesPositionDialogAddProps) => {
  // side effects
  // ------------------------------------------------------------
  useEffect(() => {
    if (isDialogOpen) {
      setValue("positionAdd", positionItem);
    }
  }, [isDialogOpen, positionItem, setValue]);

  const help = useFieldHelp();

  // render
  // ------------------------------------------------------------
  return (
    <DialogContainer
      handleDialogClose={handleDialogClose}
      isDialogOpen={isDialogOpen}
      text="Add position"
    >
      <Grid container spacing={2}>
        <Grid size={12}>
          <DialogContentText>
            <Typography component="span">
              Position will be added to all shift times.
            </Typography>
          </DialogContentText>
        </Grid>
        <Grid size={6}>
          <Controller
            control={control}
            name="positionAdd.name"
            render={({ field }) => (
              <FormControl fullWidth required variant="standard">
                <InputLabel id="position">Position</InputLabel>
                <Select
                  {...field}
                  error={Boolean(errors.positionAdd?.name)}
                  label="Position *"
                  labelId="position"
                  onChange={(event) => {
                    const positionSelected = event.target.value;
                    const positionFound = positionListDefaults.find(
                      ({ name }) => {
                        return name === positionSelected;
                      }
                    );

                    // update field
                    field.onChange(positionSelected);

                    if (positionFound) {
                      // auto-populate fields
                      setValue("positionAdd.critical", positionFound.critical);
                      setValue("positionAdd.details", positionFound.details);
                      setValue(
                        "positionAdd.endTimeOffset",
                        positionFound.endTimeOffset
                      );
                      setValue("positionAdd.lead", positionFound.lead);
                      setValue(
                        "positionAdd.prerequisite",
                        positionFound.prerequisite
                      );
                      setValue("positionAdd.role", positionFound.role);
                      setValue(
                        "positionAdd.startTimeOffset",
                        positionFound.startTimeOffset
                      );
                      setValue("positionAdd.alias", positionFound.name);
                    }
                  }}
                >
                  {positionListDefaults.map(({ positionId, name }) => {
                    return (
                      <MenuItem key={positionId} value={name}>
                        {name}
                      </MenuItem>
                    );
                  })}
                </Select>
                <FormHelperText error={Boolean(errors.positionAdd?.name)}>
                  {errors.positionAdd?.name?.message ??
                    help("type-add-position")}
                </FormHelperText>
              </FormControl>
            )}
            rules={{
              required: "Position is required",
            }}
          />
        </Grid>
        <Grid size={6}>
          <FormGroup row>
            <Controller
              control={control}
              name="positionAdd.critical"
              render={({ field: { value, ...field } }) => (
                <FormControlLabel
                  control={
                    <Checkbox
                      {...field}
                      checked={value}
                      color="secondary"
                      disabled
                    />
                  }
                  label="Critical"
                />
              )}
            />
            <Controller
              control={control}
              name="positionAdd.lead"
              render={({ field: { value, ...field } }) => (
                <FormControlLabel
                  control={
                    <Checkbox
                      {...field}
                      checked={value}
                      color="secondary"
                      disabled
                    />
                  }
                  label="Lead"
                />
              )}
            />
          </FormGroup>
        </Grid>
        <Grid size={6}>
          <Controller
            control={control}
            name="positionAdd.role"
            render={({ field }) => (
              <TextField
                {...field}
                disabled
                fullWidth
                label="Role"
                variant="standard"
              />
            )}
          />
        </Grid>
        <Grid size={6}>
          <Controller
            control={control}
            name="positionAdd.prerequisite"
            render={({ field }) => (
              <TextField
                {...field}
                disabled
                fullWidth
                label="Prerequisite"
                variant="standard"
              />
            )}
          />
        </Grid>
        <Grid size={6}>
          <Controller
            control={control}
            name="positionAdd.startTimeOffset"
            render={({ field }) => (
              <TextField
                {...field}
                disabled
                fullWidth
                label="Start time offset (min)"
                variant="standard"
              />
            )}
          />
        </Grid>
        <Grid size={6}>
          <Controller
            control={control}
            name="positionAdd.endTimeOffset"
            render={({ field }) => (
              <TextField
                {...field}
                disabled
                fullWidth
                label="End time offset (min)"
                variant="standard"
              />
            )}
          />
        </Grid>
        <Grid size={12}>
          <Controller
            control={control}
            name="positionAdd.details"
            render={({ field }) => (
              // read-only here; edited on the position's own page
              <Box>
                <Typography color="text.secondary" variant="caption">
                  Details
                </Typography>
                <FormattedText text={field.value} />
              </Box>
            )}
          />
        </Grid>
        <Grid size={12}>
          <FormHelperText>{help("type-add-position-fixed")}</FormHelperText>
        </Grid>
        <Grid size={12}>
          <DialogContentText>
            <Typography component="span">
              Fields below will apply to all existing times, and they each can
              be customized.
            </Typography>
          </DialogContentText>
        </Grid>
        <Grid size={6}>
          <Controller
            control={control}
            name="positionAdd.alias"
            render={({ field }) => (
              <TextField
                {...field}
                error={Boolean(errors.positionAdd?.alias)}
                fullWidth
                helperText={
                  errors.positionAdd?.alias?.message ?? help("time-alias")
                }
                label="Alias"
                required
                variant="standard"
              />
            )}
          />
        </Grid>
        <Grid size={3}>
          <Controller
            control={control}
            name="positionAdd.slots"
            render={({ field }) => (
              <TextField
                {...field}
                error={Boolean(errors.positionAdd?.slots)}
                fullWidth
                helperText={
                  errors.positionAdd?.slots?.message ?? help("time-slots")
                }
                label="Slots"
                required
                type="number"
                variant="standard"
              />
            )}
            rules={{
              required: "Slots is required",
            }}
          />
        </Grid>
        <Grid size={3}>
          <Controller
            control={control}
            name="positionAdd.sapPoints"
            render={({ field }) => (
              <TextField
                {...field}
                error={Boolean(errors.positionAdd?.sapPoints)}
                fullWidth
                helperText={
                  errors.positionAdd?.sapPoints?.message ?? help("time-csp")
                }
                label="CSP"
                required
                type="number"
                variant="standard"
              />
            )}
            rules={{
              required: "CSP is required",
            }}
          />
        </Grid>
      </Grid>
      <DialogActions>
        <Button
          startIcon={<CloseIcon />}
          onClick={handleDialogClose}
          type="button"
          variant="outlined"
        >
          Cancel
        </Button>
        <Button
          disabled={Boolean(errors.positionAdd)}
          onClick={() => {
            if (getValues("positionAdd.name") === "") {
              setError("positionAdd.name", {
                type: "required",
                message: "Position is required",
              });
            }
            if (getValues("positionAdd.alias") === "") {
              setError("positionAdd.alias", {
                type: "required",
                message: "Alias is required",
              });
            }
            if (!errors.positionAdd) {
              const positionFound = positionListDefaults.find(({ name }) => {
                return name === getValues("positionAdd.name");
              });

              handlePositionAdd({
                ...getValues("positionAdd"),
                positionId: Number(positionFound?.positionId),
              });
              handleDialogClose();
            }
          }}
          startIcon={<GroupAddIcon />}
          type="button"
          variant="contained"
        >
          Add position
        </Button>
      </DialogActions>
    </DialogContainer>
  );
};
