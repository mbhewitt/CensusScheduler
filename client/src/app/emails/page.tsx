import { Emails } from "@/app/emails/Emails";
import { AuthGate } from "@/components/general/AuthGate";
import { ACCOUNT_TYPE_CONTENT_EDITOR } from "@/constants";

export const metadata = {
  title: "Census | Emails",
};
const EmailsPage = () => {
  // render
  // ------------------------------------------------------------
  // SuperAdmins + ContentEditors, the same people the save route takes (#795)
  return (
    <AuthGate accountTypeToCheck={ACCOUNT_TYPE_CONTENT_EDITOR}>
      <Emails />
    </AuthGate>
  );
};

export default EmailsPage;
