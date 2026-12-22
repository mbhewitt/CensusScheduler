import {
  Box,
  Card,
  CardContent,
  Checkbox,
  Divider,
  FormControl,
  FormControlLabel,
  FormGroup,
  FormHelperText,
  Grid,
  InputLabel,
  MenuItem,
  Select,
  TextField,
} from "@mui/material";
import { Control, Controller, FieldErrors } from "react-hook-form";

import { DescriptionField } from "@/components/content/DescriptionField";
import { useFieldHelp } from "@/components/content/useFieldHelp";
import type { IResShiftPositionDefaults } from "@/components/types/shifts/positions";
import { COLOR_BURNING_MAN_BROWN } from "@/constants";
import { ensure } from "@/utils/ensure";

export interface IFormValues {
  critical: boolean;
  details: string;
  endTimeOffset: number;
  id: number;
  lead: boolean;
  name: string;
  prerequisite: {
    name: string;
  };
  role: { name: string };
  hiddenRole: { name: string };
  startTimeOffset: number;
}
interface IShiftPositionsFormProps {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  control: Control<IFormValues, any>;
  dataDefaults: IResShiftPositionDefaults;
  errors: FieldErrors<IFormValues>;
  historyId?: number; // set when updating: enables the details History
  positionName: string;
}

// utilities
// ------------------------------------------------------------
export const findList = (
  dataDefaults: IResShiftPositionDefaults,
  formValues: IFormValues
) => {
  const prerequisiteIdFound = formValues.prerequisite.name
    ? ensure(
        dataDefaults.prerequisiteList.find(({ name }: { name: string }) => {
          return name === formValues.prerequisite.name;
        })
      ).id
    : null;
  const roleIdFound = formValues.role.name
    ? ensure(
        dataDefaults.roleList.find(({ name }: { name: string }) => {
          return name === formValues.role.name;
        })
      ).id
    : null;

  const hiddenRoleIdFound = formValues.hiddenRole.name
    ? ensure(
        dataDefaults.roleList.find(({ name }: { name: string }) => {
          return name === formValues.hiddenRole.name;
        })
      ).id
    : null;

  return [prerequisiteIdFound, roleIdFound, hiddenRoleIdFound];
};

export const defaultValues: IFormValues = {
  critical: false,
  details: "",
  endTimeOffset: 0,
  id: 0,
  lead: false,
  name: "",
  prerequisite: {
    name: "",
  },
  role: { name: "" },
  hiddenRole: { name: "" },
  startTimeOffset: 0,
};
export const ShiftPositionsForm = ({
  control,
  dataDefaults,
  errors,
  historyId,
  positionName,
}: IShiftPositionsFormProps) => {
  const help = useFieldHelp();

  // render
  // ------------------------------------------------------------
  return (
    <>
      <Box
        sx={{
          mb: 3,
        }}
      >
        <Card>
          <CardContent>
            <Grid container spacing={2}>
              <Grid size={6}>
                <Controller
                  control={control}
                  name="name"
                  render={({ field }) => (
                    <TextField
                      {...field}
                      error={Boolean(errors.name)}
                      fullWidth
                      helperText={errors.name?.message ?? help("position-name")}
                      label="Name"
                      required
                      variant="standard"
                    />
                  )}
                  rules={{
                    required: "Name is required",
                    validate: {
                      required: (value) => {
                        return Boolean(value.trim()) || "Name is required";
                      },
                      positionNameAvailable: (value) => {
                        const isPositionNameAvailable =
                          value === positionName ||
                          dataDefaults.positionList.every(
                            ({ name }) => name !== value
                          );

                        return (
                          isPositionNameAvailable ||
                          `${value} position has been added already`
                        );
                      },
                    },
                  }}
                />
              </Grid>
              <Grid size={6}>
                <FormGroup>
                  <Controller
                    control={control}
                    name="critical"
                    render={({ field: { value, ...field } }) => (
                      <FormControlLabel
                        control={
                          <Checkbox
                            {...field}
                            checked={value}
                            color="secondary"
                          />
                        }
                        label="Critical"
                      />
                    )}
                  />
                  <FormHelperText sx={{ mb: 1, mt: 0 }}>
                    {help("position-critical")}
                  </FormHelperText>
                  <Controller
                    control={control}
                    name="lead"
                    render={({ field: { value, ...field } }) => (
                      <FormControlLabel
                        control={
                          <Checkbox
                            {...field}
                            checked={value}
                            color="secondary"
                          />
                        }
                        label="Lead"
                      />
                    )}
                  />
                  <FormHelperText sx={{ mb: 1, mt: 0 }}>
                    {help("position-lead")}
                  </FormHelperText>
                </FormGroup>
              </Grid>
              <Grid size={6}>
                <Controller
                  control={control}
                  name="role.name"
                  render={({ field }) => (
                    <FormControl fullWidth variant="standard">
                      <InputLabel id="role">Role</InputLabel>
                      <Select
                        {...field}
                        error={Boolean(errors.role?.name)}
                        label="Role"
                        labelId="role"
                      >
                        <MenuItem key={0} value="">
                          <em>None</em>
                        </MenuItem>
                        {dataDefaults.roleList.map(({ id, name }) => (
                          <MenuItem key={id} value={name}>
                            {name}
                          </MenuItem>
                        ))}
                      </Select>
                      <FormHelperText>{help("position-role")}</FormHelperText>
                    </FormControl>
                  )}
                />
              </Grid>
              <Grid size={6}>
                <Controller
                  control={control}
                  name="hiddenRole.name"
                  render={({ field }) => (
                    <FormControl fullWidth variant="standard">
                      <InputLabel id="hiddenRole">Hidden from role</InputLabel>
                      <Select
                        {...field}
                        label="Hidden from role"
                        labelId="hiddenRole"
                      >
                        <MenuItem key={0} value="">
                          <em>None</em>
                        </MenuItem>
                        {dataDefaults.roleList.map(({ id, name }) => (
                          <MenuItem key={id} value={name}>
                            {name}
                          </MenuItem>
                        ))}
                      </Select>
                      <FormHelperText>
                        {help("position-hidden-role")}
                      </FormHelperText>
                    </FormControl>
                  )}
                />
              </Grid>
              <Grid size={6}>
                <Controller
                  control={control}
                  name="prerequisite.name"
                  render={({ field }) => (
                    <FormControl fullWidth variant="standard">
                      <InputLabel id="prerequisite">Prerequisite</InputLabel>
                      <Select
                        {...field}
                        error={Boolean(errors.prerequisite?.name)}
                        label="Prerequisite"
                        labelId="prerequisite"
                      >
                        <MenuItem key={0} value="">
                          <em>None</em>
                        </MenuItem>
                        {dataDefaults.prerequisiteList.map(({ id, name }) => (
                          <MenuItem key={id} value={name}>
                            {name}
                          </MenuItem>
                        ))}
                      </Select>
                      <FormHelperText>
                        {help("position-prerequisite")}
                      </FormHelperText>
                    </FormControl>
                  )}
                />
              </Grid>
              <Grid size={3}>
                <Controller
                  control={control}
                  name="startTimeOffset"
                  render={({ field }) => (
                    <TextField
                      {...field}
                      fullWidth
                      helperText={help("position-start-offset")}
                      label="Start time offset"
                      variant="standard"
                    />
                  )}
                />
              </Grid>
              <Grid size={3}>
                <Controller
                  control={control}
                  name="endTimeOffset"
                  render={({ field }) => (
                    <TextField
                      {...field}
                      fullWidth
                      helperText={help("position-end-offset")}
                      label="End time offset"
                      variant="standard"
                    />
                  )}
                />
              </Grid>
              <Grid size={12}>
                <Controller
                  control={control}
                  name="details"
                  render={({ field }) => (
                    <DescriptionField
                      helperText={help("position-details")}
                      history={
                        historyId
                          ? { id: historyId, kind: "position" }
                          : undefined
                      }
                      label="Details"
                      onChange={field.onChange}
                      value={field.value}
                    />
                  )}
                />
              </Grid>
            </Grid>
          </CardContent>
        </Card>
      </Box>
      <Divider sx={{ borderColor: COLOR_BURNING_MAN_BROWN, mb: 3 }} />
    </>
  );
};
