import { PasscodeReset } from "@/app/passcode-reset/PasscodeReset";
import { AuthGate } from "@/components/general/AuthGate";
import { ACCOUNT_TYPE_SUPER_ADMIN } from "@/constants";

export const metadata = {
  title: "Census | Reset passcode",
};

// #940 R2: Admins and ResetPassword; the API enforces it
const PasscodeResetPage = () => (
  <AuthGate
    accountTypeToCheck={ACCOUNT_TYPE_SUPER_ADMIN}
    permission="volunteer_passcode:reset"
  >
    <PasscodeReset />
  </AuthGate>
);

export default PasscodeResetPage;
