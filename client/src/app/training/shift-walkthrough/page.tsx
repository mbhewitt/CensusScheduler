import { ShiftWalk } from "@/app/training/shift-walkthrough/ShiftWalk";
import { AuthGate } from "@/components/general/AuthGate";
import { ACCOUNT_TYPE_AUTHENTICATED } from "@/constants";

export const metadata = {
  title: "Census | Walk through a shift",
};

// progress is saved to the account, so sign in first
const ShiftWalkPage = () => (
  <AuthGate accountTypeToCheck={ACCOUNT_TYPE_AUTHENTICATED}>
    <ShiftWalk />
  </AuthGate>
);

export default ShiftWalkPage;
