import { Publishing } from "@/app/publishing/Publishing";
import { AuthGate } from "@/components/general/AuthGate";
import { ACCOUNT_TYPE_SUPER_ADMIN } from "@/constants";

export const metadata = {
  title: "Census | Publishing",
};
const PublishingPage = () => (
  <AuthGate accountTypeToCheck={ACCOUNT_TYPE_SUPER_ADMIN}>
    <Publishing />
  </AuthGate>
);

export default PublishingPage;
