import { SafetyScene } from "@/app/training/safety-scene/SafetyScene";
import { AuthGate } from "@/components/general/AuthGate";
import { ACCOUNT_TYPE_AUTHENTICATED } from "@/constants";

export const metadata = {
  title: "Census | Safety scene practice",
};

// progress is saved to the account (#967), so sign in first
const SafetyScenePage = () => (
  <AuthGate accountTypeToCheck={ACCOUNT_TYPE_AUTHENTICATED}>
    <SafetyScene />
  </AuthGate>
);

export default SafetyScenePage;
