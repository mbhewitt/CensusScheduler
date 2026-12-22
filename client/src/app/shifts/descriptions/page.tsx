import { ShiftDescriptions } from "@/app/shifts/descriptions/ShiftDescriptions";
import { AuthGate } from "@/components/general/AuthGate";
import { ACCOUNT_TYPE_SUPER_ADMIN } from "@/constants";

export const metadata = {
  title: "Census | Shift descriptions",
};
const ShiftDescriptionsPage = () => (
  <AuthGate
    accountTypeToCheck={ACCOUNT_TYPE_SUPER_ADMIN}
    permission="shift_setup:update"
  >
    <ShiftDescriptions />
  </AuthGate>
);

export default ShiftDescriptionsPage;
