import { ShiftTypes } from "@/app/shifts/types/ShiftTypes";
import { AuthGate } from "@/components/general/AuthGate";
import { ACCOUNT_TYPE_SUPER_ADMIN } from "@/constants";

export const metadata = {
  title: "Census | Shift types",
};
const ShiftTypesPage = () => {
  // render
  // ------------------------------------------------------------
  return (
    <AuthGate
      accountTypeToCheck={ACCOUNT_TYPE_SUPER_ADMIN}
      permission="shift_setup:update"
    >
      <ShiftTypes />
    </AuthGate>
  );
};

export default ShiftTypesPage;
