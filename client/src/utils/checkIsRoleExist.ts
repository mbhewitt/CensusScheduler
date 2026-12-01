import type { IResVolunteerRoleItem } from "@/components/types/volunteers";
import {
  ACCOUNT_TYPE_ADMIN,
  ACCOUNT_TYPE_AUTHENTICATED,
  ROLE_BEHAVIORAL_STANDARDS_ID,
  ROLE_CENSUS_DRIVER_ID,
  ROLE_CONTENT_EDITOR_ID,
  ROLE_FORM_EDITOR_ID,
  ROLE_LEAD_INVITE_ID,
  ROLE_SUPER_ADMIN_ID,
} from "@/constants";
import { IAccountTypePayload } from "@/state/developer-mode/reducer";

// check for authentication
export const checkIsAuthenticated = (
  { isEnabled, value }: IAccountTypePayload,
  isAuthenticatedSession: boolean
) => {
  return (
    // for dev mode
    (isEnabled &&
      (value === ACCOUNT_TYPE_ADMIN || value === ACCOUNT_TYPE_AUTHENTICATED)) ||
    // for signing in
    (!isEnabled && isAuthenticatedSession)
  );
};

// check for general role
const checkIsRoleExist = (roleId: number, roleList: IResVolunteerRoleItem[]) =>
  roleList && roleList.some((roleItem) => roleItem.id === roleId);
// check for admin role, including when dev mode is on
export const checkIsAdmin = (
  { isEnabled, value }: IAccountTypePayload,
  roleList: IResVolunteerRoleItem[]
) => {
  return (
    (isEnabled && value === ACCOUNT_TYPE_ADMIN) ||
    // #940 R3: role 1 (renamed Admin) is the only admin role
    (!isEnabled && checkIsRoleExist(ROLE_SUPER_ADMIN_ID, roleList))
  );
};
// check for behavioral standards signed role
export const checkIsBehavioralStandardsSigned = (
  roleList: IResVolunteerRoleItem[]
) => {
  return checkIsRoleExist(ROLE_BEHAVIORAL_STANDARDS_ID, roleList);
};
// #844: SuperAdmin or FormEditor may edit forms
export const checkIsFormEditor = (
  accountType: IAccountTypePayload,
  roleList: IResVolunteerRoleItem[]
) =>
  checkIsSuperAdmin(accountType, roleList) ||
  (!accountType.isEnabled && checkIsRoleExist(ROLE_FORM_EDITOR_ID, roleList));
// #795: SuperAdmin or ContentEditor may edit app copy and email text
export const checkIsContentEditor = (
  accountType: IAccountTypePayload,
  roleList: IResVolunteerRoleItem[]
) =>
  checkIsSuperAdmin(accountType, roleList) ||
  (!accountType.isEnabled &&
    checkIsRoleExist(ROLE_CONTENT_EDITOR_ID, roleList));
// check for super admin role, including when dev mode is on
export const checkIsSuperAdmin = (
  { isEnabled }: IAccountTypePayload,
  roleList: IResVolunteerRoleItem[]
) => {
  return !isEnabled && checkIsRoleExist(ROLE_SUPER_ADMIN_ID, roleList);
};
// #760: the lead-shifts page is for invitees, drivers, and who schedules them
export const checkIsLeadRound = (
  accountType: IAccountTypePayload,
  roleList: IResVolunteerRoleItem[]
) =>
  checkIsAdmin(accountType, roleList) ||
  checkIsFormEditor(accountType, roleList) ||
  checkIsRoleExist(ROLE_LEAD_INVITE_ID, roleList) ||
  checkIsRoleExist(ROLE_CENSUS_DRIVER_ID, roleList);
