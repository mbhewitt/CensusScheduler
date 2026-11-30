import { SamplingGame } from "@/app/training/sampling-game/SamplingGame";
import { AuthGate } from "@/components/general/AuthGate";
import { ACCOUNT_TYPE_AUTHENTICATED } from "@/constants";

export const metadata = {
  title: "Census | Random Sampling practice",
};

// progress is saved to the account (#911), so sign in first
const SamplingGamePage = () => (
  <AuthGate accountTypeToCheck={ACCOUNT_TYPE_AUTHENTICATED}>
    <SamplingGame />
  </AuthGate>
);

export default SamplingGamePage;
