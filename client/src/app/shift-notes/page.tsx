import { ShiftNotesReview } from "@/app/shift-notes/ShiftNotesReview";
import { AuthGate } from "@/components/general/AuthGate";
import { ACCOUNT_TYPE_AUTHENTICATED } from "@/constants";

export const metadata = {
  title: "Census | Shift notes",
};

// #744: the API lets coordinators, Managers and Admins in
const ShiftNotesPage = () => (
  <AuthGate accountTypeToCheck={ACCOUNT_TYPE_AUTHENTICATED}>
    <ShiftNotesReview />
  </AuthGate>
);

export default ShiftNotesPage;
