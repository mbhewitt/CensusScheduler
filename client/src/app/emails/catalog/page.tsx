import { EmailCatalog } from "@/app/emails/catalog/EmailCatalog";
import { AuthGate } from "@/components/general/AuthGate";
import { ACCOUNT_TYPE_SUPER_ADMIN } from "@/constants";

export const metadata = {
  title: "Census | Email catalog",
};
const EmailCatalogPage = () => (
  <AuthGate accountTypeToCheck={ACCOUNT_TYPE_SUPER_ADMIN}>
    <EmailCatalog />
  </AuthGate>
);

export default EmailCatalogPage;
