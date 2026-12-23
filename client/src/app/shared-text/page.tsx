import { SharedText } from "@/app/shared-text/SharedText";
import { AuthGate } from "@/components/general/AuthGate";
import { ACCOUNT_TYPE_CONTENT_EDITOR } from "@/constants";

export const metadata = {
  title: "Census | Shared text",
};

// SuperAdmins + ContentEditors, the same check as the menu entry and the save
// route (#795)
const SharedTextPage = () => (
  <AuthGate accountTypeToCheck={ACCOUNT_TYPE_CONTENT_EDITOR}>
    <SharedText />
  </AuthGate>
);

export default SharedTextPage;
