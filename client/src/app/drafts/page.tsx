import { Drafts } from "@/app/drafts/Drafts";
import { AuthGate } from "@/components/general/AuthGate";
import { ACCOUNT_TYPE_ADMIN } from "@/constants";

export const metadata = {
  title: "Census | Drafts",
};

// SuperAdmins + FormEditors; the API enforces it (#907)
const DraftsPage = () => (
  <AuthGate
    accountTypeToCheck={ACCOUNT_TYPE_ADMIN}
    permission="shift_setup:update"
  >
    <Drafts />
  </AuthGate>
);

export default DraftsPage;
