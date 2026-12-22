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
  grantRoleIds: number[];
  enrollPositionId: number | "";
  noSignup: boolean;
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
  grantRoleIds: [],
  enrollPositionId: "",
  noSignup: false,
  startTimeOffset: 0,
};
export const ShiftPositionsForm = ({
  control,
  dataDefaults,
  errors,
  historyId,
  positionName,
}: IShiftPositionsFormProps) => {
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
                      helperText={errors.name?.message}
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
                <FormGroup row>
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
                  <Controller
                    control={control}
                    name="noSignup"
                    render={({ field: { value, ...field } }) => (
                      <FormControlLabel
                        control={
                          <Checkbox
                            {...field}
                            checked={value}
                            color="secondary"
                          />
                        }
                        label="No sign-up (added automatically)"
                      />
                    )}
                  />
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
                    </FormControl>
                  )}
                />
              </Grid>
              <Grid size={12}>
                <Controller
                  control={control}
                  name="grantRoleIds"
                  render={({ field }) => (
                    <FormControl fullWidth variant="standard">
                      <InputLabel id="grantRoles">
                        Roles given when assigned
                      </InputLabel>
                      <Select
                        {...field}
                        label="Roles given when assigned"
                        labelId="grantRoles"
                        multiple
                      >
                        {dataDefaults.grantRoleList.map(({ id, name }) => (
                          <MenuItem key={id} value={id}>
                            {name}
                          </MenuItem>
                        ))}
                      </Select>
                      <FormHelperText>
                        Signing up gives these roles, and they stay if the
                        person comes off the shift. Only an Admin can change
                        this.
                      </FormHelperText>
                    </FormControl>
                  )}
                />
              </Grid>
              <Grid size={12}>
                <Controller
                  control={control}
                  name="enrollPositionId"
                  render={({ field }) => (
                    <FormControl fullWidth variant="standard">
                      <InputLabel id="enrollPosition">
                        Also enroll in
                      </InputLabel>
                      <Select
                        {...field}
                        label="Also enroll in"
                        labelId="enrollPosition"
                      >
                        <MenuItem key={0} value="">
                          <em>None</em>
                        </MenuItem>
                        {dataDefaults.enrollList
                          .filter(({ name }) => name !== positionName)
                          .map(({ id, name }) => (
                            <MenuItem key={id} value={id}>
                              {name}
                            </MenuItem>
                          ))}
                      </Select>
                      <FormHelperText>
                        For a lead position: whoever holds it is signed up for
                        this training position, and taken off when they hold no
                        lead position that links to it.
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
