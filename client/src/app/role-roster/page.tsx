import { RoleRoster } from "@/app/role-roster/RoleRoster";
import { AuthGate } from "@/components/general/AuthGate";
import { ACCOUNT_TYPE_SUPER_ADMIN } from "@/constants";

export const metadata = {
  title: "Census | Role roster",
};

// #588; the API enforces super admin
const RoleRosterPage = () => (
  <AuthGate accountTypeToCheck={ACCOUNT_TYPE_SUPER_ADMIN}>
    <RoleRoster />
  </AuthGate>
);

export default RoleRosterPage;
