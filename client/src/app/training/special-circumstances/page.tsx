import { SpecialCircumstances } from "@/app/training/special-circumstances/SpecialCircumstances";
import { AuthGate } from "@/components/general/AuthGate";
import { ACCOUNT_TYPE_AUTHENTICATED } from "@/constants";

export const metadata = {
  title: "Census | Special Circumstances role-play",
};

// progress is saved to the account, so sign in first
const SpecialCircumstancesPage = () => (
  <AuthGate accountTypeToCheck={ACCOUNT_TYPE_AUTHENTICATED}>
    <SpecialCircumstances />
  </AuthGate>
);

export default SpecialCircumstancesPage;
