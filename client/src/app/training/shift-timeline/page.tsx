import { ShiftTimeline } from "@/app/training/shift-timeline/ShiftTimeline";
import { AuthGate } from "@/components/general/AuthGate";
import { ACCOUNT_TYPE_AUTHENTICATED } from "@/constants";

export const metadata = {
  title: "Census | Shift timeline practice",
};

// progress is saved to the account (#967), so sign in first
const ShiftTimelinePage = () => (
  <AuthGate accountTypeToCheck={ACCOUNT_TYPE_AUTHENTICATED}>
    <ShiftTimeline />
  </AuthGate>
);

export default ShiftTimelinePage;
