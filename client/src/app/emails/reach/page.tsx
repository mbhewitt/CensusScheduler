import { EmailCoverage } from "@/app/emails/reach/EmailCoverage";
import { AuthGate } from "@/components/general/AuthGate";
import { ACCOUNT_TYPE_SUPER_ADMIN } from "@/constants";

export const metadata = {
  title: "Census | Email coverage",
};
const EmailCoveragePage = () => (
  <AuthGate accountTypeToCheck={ACCOUNT_TYPE_SUPER_ADMIN}>
    <EmailCoverage />
  </AuthGate>
);

export default EmailCoveragePage;
