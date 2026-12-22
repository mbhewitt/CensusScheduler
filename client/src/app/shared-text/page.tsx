import { SharedText } from "@/app/shared-text/SharedText";
import { AuthGate } from "@/components/general/AuthGate";
import { ACCOUNT_TYPE_AUTHENTICATED } from "@/constants";

export const metadata = {
  title: "Census | Shared text",
};

// the text isn't private; only SuperAdmins + ContentEditors get Edit, and the
// API enforces it (#795)
const SharedTextPage = () => (
  <AuthGate accountTypeToCheck={ACCOUNT_TYPE_AUTHENTICATED}>
    <SharedText />
  </AuthGate>
);

export default SharedTextPage;
