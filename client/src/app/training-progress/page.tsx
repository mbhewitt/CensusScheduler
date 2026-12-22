import { TrainingProgress } from "@/app/training-progress/TrainingProgress";
import { AuthGate } from "@/components/general/AuthGate";
import { ACCOUNT_TYPE_SUPER_ADMIN } from "@/constants";

export const metadata = {
  title: "Census | Training progress",
};
const TrainingProgressPage = () => (
  <AuthGate
    accountTypeToCheck={ACCOUNT_TYPE_SUPER_ADMIN}
    permission="training:progress"
  >
    <TrainingProgress />
  </AuthGate>
);

export default TrainingProgressPage;
