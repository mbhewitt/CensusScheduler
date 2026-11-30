import { LeadShifts } from "@/app/lead-shifts/LeadShifts";
import { AuthGate } from "@/components/general/AuthGate";
import { ACCOUNT_TYPE_AUTHENTICATED } from "@/constants";

export const metadata = {
  title: "Census | Lead shifts",
};

// #760: invitees answer, FormEditors/admins schedule; the API checks roles
const LeadShiftsPage = () => (
  <AuthGate accountTypeToCheck={ACCOUNT_TYPE_AUTHENTICATED}>
    <LeadShifts />
  </AuthGate>
);

export default LeadShiftsPage;
