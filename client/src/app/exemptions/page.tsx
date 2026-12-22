import { Exemptions } from "@/app/exemptions/Exemptions";
import { AuthGate } from "@/components/general/AuthGate";
import { ACCOUNT_TYPE_SUPER_ADMIN } from "@/constants";

export const metadata = {
  title: "Census | Exemptions",
};

// #613; the API enforces exemptions:manage
const ExemptionsPage = () => (
  <AuthGate
    accountTypeToCheck={ACCOUNT_TYPE_SUPER_ADMIN}
    permission="exemptions:manage"
  >
    <Exemptions />
  </AuthGate>
);

export default ExemptionsPage;
