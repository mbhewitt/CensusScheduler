import { SpotTheError } from "@/app/training/spot-the-error/SpotTheError";
import { AuthGate } from "@/components/general/AuthGate";
import { ACCOUNT_TYPE_AUTHENTICATED } from "@/constants";

export const metadata = {
  title: "Census | Spot the error",
};

// progress is saved to the account, so sign in first
const SpotTheErrorPage = () => (
  <AuthGate accountTypeToCheck={ACCOUNT_TYPE_AUTHENTICATED}>
    <SpotTheError />
  </AuthGate>
);

export default SpotTheErrorPage;
