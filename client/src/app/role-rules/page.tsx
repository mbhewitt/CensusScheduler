import { RoleRules } from "@/app/role-rules/RoleRules";
import { AuthGate } from "@/components/general/AuthGate";
import { ACCOUNT_TYPE_SUPER_ADMIN } from "@/constants";

export const metadata = {
  title: "Census | Roles on join",
};

// #426; the API enforces super admin
const RoleRulesPage = () => (
  <AuthGate accountTypeToCheck={ACCOUNT_TYPE_SUPER_ADMIN}>
    <RoleRules />
  </AuthGate>
);

export default RoleRulesPage;
