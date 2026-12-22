import { Drafts } from "@/app/drafts/Drafts";
import { AuthGate } from "@/components/general/AuthGate";
import { ACCOUNT_TYPE_FORM_EDITOR } from "@/constants";

export const metadata = {
  title: "Census | Drafts",
};

// Admins, FormEditors and (shift drafts only) ShiftEditors, as /api/drafts
// enforces (#907, #940)
const DraftsPage = () => (
  <AuthGate
    accountTypeToCheck={ACCOUNT_TYPE_FORM_EDITOR}
    permission="shift_setup:update"
  >
    <Drafts />
  </AuthGate>
);

export default DraftsPage;
