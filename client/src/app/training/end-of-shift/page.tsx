import { EndOfShift } from "@/app/training/end-of-shift/EndOfShift";
import { AuthGate } from "@/components/general/AuthGate";
import { ACCOUNT_TYPE_AUTHENTICATED } from "@/constants";

export const metadata = {
  title: "Census | End of shift practice",
};

// progress is saved to the account (#959), so sign in first
const EndOfShiftPage = () => (
  <AuthGate accountTypeToCheck={ACCOUNT_TYPE_AUTHENTICATED}>
    <EndOfShift />
  </AuthGate>
);

export default EndOfShiftPage;
