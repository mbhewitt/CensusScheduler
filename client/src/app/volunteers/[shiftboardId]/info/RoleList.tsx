import { VerifiedUser as VerifiedUserIcon } from "@mui/icons-material";
import {
  Autocomplete,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  TextField,
  Typography,
} from "@mui/material";
import { useState } from "react";

import type { IResRoleRowItem } from "@/components/types/roles";
import { ROLE_ADMIN_ID, ROLE_SUPER_ADMIN_ID } from "@/constants";
import { compareRoles, roleGroup, roleLabel } from "@/lib/roleLabels";

// can't be removed from this page
const PROTECTED = [ROLE_ADMIN_ID, ROLE_SUPER_ADMIN_ID];

// UX-41: the roles a person has (click removes), and a searchable, grouped
// picker to add one.
export const RoleList = ({
  held,
  onToggle,
  roles,
}: {
  held: number[];
  onToggle: (roleId: number, roleName: string, hasRole: boolean) => void;
  roles: IResRoleRowItem[];
}) => {
  const [query, setQuery] = useState("");
  const sorted = [...roles].sort(compareRoles);
  const has = sorted.filter((r) => held.includes(r.id));

  return (
    <>
      {has.length === 0 && (
        <Typography color="text.secondary">No roles yet.</Typography>
      )}
      <List disablePadding sx={{ mb: 2 }}>
        {has.map((r) => {
          const text = (
            <>
              <ListItemIcon sx={{ minWidth: 36 }}>
                <VerifiedUserIcon color="secondary" />
              </ListItemIcon>
              <ListItemText
                primary={roleLabel(r.name)}
                secondary={roleGroup(r.name)}
              />
            </>
          );
          return PROTECTED.includes(r.id) ? (
            <ListItem key={r.id} sx={{ px: 2 }}>
              {text}
              <Typography color="text.secondary" variant="caption">
                protected
              </Typography>
            </ListItem>
          ) : (
            <ListItem disablePadding key={r.id}>
              <ListItemButton
                onClick={() => onToggle(r.id, roleLabel(r.name), true)}
              >
                {text}
                <Typography color="text.secondary" variant="caption">
                  remove
                </Typography>
              </ListItemButton>
            </ListItem>
          );
        })}
      </List>
      <Autocomplete
        blurOnSelect
        getOptionKey={(r) => r.id}
        getOptionLabel={(r) => roleLabel(r.name)}
        groupBy={(r) => roleGroup(r.name)}
        inputValue={query}
        // "reset" is MUI echoing the choice back: keep the box empty
        onInputChange={(_, value, reason) =>
          setQuery(reason === "reset" ? "" : value)
        }
        onChange={(_, r) => r && onToggle(r.id, roleLabel(r.name), false)}
        options={sorted.filter((r) => !held.includes(r.id))}
        renderInput={(params) => <TextField {...params} label="Add a role" />}
        value={null}
      />
    </>
  );
};
