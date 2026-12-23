import { Checks } from "@/app/checks/Checks";
import { AuthGate } from "@/components/general/AuthGate";
import { ACCOUNT_TYPE_SUPER_ADMIN } from "@/constants";

export const metadata = {
  title: "Census | Sign-up checks",
};

const ChecksPage = () => {
  return (
    <AuthGate accountTypeToCheck={ACCOUNT_TYPE_SUPER_ADMIN}>
      <Checks />
    </AuthGate>
  );
};

export default ChecksPage;
