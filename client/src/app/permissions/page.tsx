import { Permissions } from "@/app/permissions/Permissions";
import { AuthGate } from "@/components/general/AuthGate";
import { ACCOUNT_TYPE_SUPER_ADMIN } from "@/constants";

export const metadata = {
  title: "Census | Permissions",
};

// #940 R12; the API enforces permissions:manage
const PermissionsPage = () => (
  <AuthGate
    accountTypeToCheck={ACCOUNT_TYPE_SUPER_ADMIN}
    permission="permissions:manage"
  >
    <Permissions />
  </AuthGate>
);

export default PermissionsPage;
