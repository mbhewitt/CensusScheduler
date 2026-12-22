import { TrafficTamer } from "@/app/training/traffic-tamer/TrafficTamer";
import { AuthGate } from "@/components/general/AuthGate";
import { ACCOUNT_TYPE_AUTHENTICATED } from "@/constants";

export const metadata = {
  title: "Census | Traffic Tamer practice",
};

// progress is saved to the account (#959), so sign in first
const TrafficTamerPage = () => (
  <AuthGate accountTypeToCheck={ACCOUNT_TYPE_AUTHENTICATED}>
    <TrafficTamer />
  </AuthGate>
);

export default TrafficTamerPage;
