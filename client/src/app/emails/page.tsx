import { Emails } from "@/app/emails/Emails";
import { AuthGate } from "@/components/general/AuthGate";
import { ACCOUNT_TYPE_AUTHENTICATED } from "@/constants";

export const metadata = {
  title: "Census | Emails",
};
const EmailsPage = () => {
  // render
  // ------------------------------------------------------------
  // the text isn't private; only SuperAdmins + ContentEditors get Edit, and
  // the API enforces it (#795)
  return (
    <AuthGate accountTypeToCheck={ACCOUNT_TYPE_AUTHENTICATED}>
      <Emails />
    </AuthGate>
  );
};

export default EmailsPage;
