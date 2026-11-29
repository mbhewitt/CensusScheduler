import { ShiftNotices } from "@/app/shifts/notices/ShiftNotices";
import { AuthGate } from "@/components/general/AuthGate";
import { ACCOUNT_TYPE_SUPER_ADMIN } from "@/constants";

export const metadata = {
  title: "Census | Shift notices",
};
const ShiftNoticesPage = () => {
  // render
  // ------------------------------------------------------------
  return (
    <AuthGate accountTypeToCheck={ACCOUNT_TYPE_SUPER_ADMIN}>
      <ShiftNotices />
    </AuthGate>
  );
};

export default ShiftNoticesPage;
