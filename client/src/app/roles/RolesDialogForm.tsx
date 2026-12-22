import { Stack, TextField } from "@mui/material";
import { Control, Controller, FieldErrors } from "react-hook-form";

import type { IResRoleRowItem } from "@/components/types/roles";

export interface IFormValues {
  displayName: string;
  name: string;
  notes: string;
}
interface IRolesDialogFormProps {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  control: Control<IFormValues, any>;
  errors: FieldErrors<IFormValues>;
  roleList: IResRoleRowItem[];
  roleName: string;
  // #852: a built-in role keeps its name
  isNameLocked?: boolean;
}

export const defaultValues: IFormValues = {
  displayName: "",
  name: "",
  notes: "",
};
export const RolesDialogForm = ({
  control,
  errors,
  isNameLocked = false,
  roleList,
  roleName,
}: IRolesDialogFormProps) => {
  // render
  // ------------------------------------------------------------
  return (
    <Stack spacing={2}>
      <Controller
        control={control}
        name="name"
        render={({ field }) => (
          <TextField
            {...field}
            fullWidth
            error={Boolean(errors.name)}
            helperText={
              errors.name?.message ??
              (isNameLocked
                ? "Built-in role: the name can't be changed."
                : "The app's internal name for the role.")
            }
            label="Name"
            required
            slotProps={{ input: { readOnly: isNameLocked } }}
            variant="standard"
          />
        )}
        rules={{
          required: "Name is required",
          validate: {
            required: (value) => {
              return Boolean(value.trim()) || "Name is required";
            },
            roleNameAvailable: (value) => {
              const isRoleNameAvailable =
                value === roleName ||
                roleList.every(({ name }) => name !== value);

              return (
                isRoleNameAvailable || `${value} role has been added already`
              );
            },
          },
        }}
      />
      <Controller
        control={control}
        name="displayName"
        render={({ field }) => (
          <TextField
            {...field}
            fullWidth
            helperText="What people see. Leave blank to show the name."
            label="Display name"
            slotProps={{ htmlInput: { maxLength: 128 } }}
            variant="standard"
          />
        )}
      />
      <Controller
        control={control}
        name="notes"
        render={({ field }) => (
          <TextField
            {...field}
            fullWidth
            helperText="For admins only: what the role is for, who gets it, what it opens."
            label="Notes"
            minRows={2}
            multiline
            slotProps={{ htmlInput: { maxLength: 2000 } }}
            variant="standard"
          />
        )}
      />
    </Stack>
  );
};
