import { Forms } from "@/app/forms/Forms";
import { AuthGate } from "@/components/general/AuthGate";
import { ACCOUNT_TYPE_FORM_EDITOR } from "@/constants";

export const metadata = {
  title: "Census | Forms",
};
// form editors and results roles; the menu uses the same two checks
const Page = () => (
  <AuthGate
    accountTypeToCheck={ACCOUNT_TYPE_FORM_EDITOR}
    permission="form_results"
  >
    <Forms />
  </AuthGate>
);

export default Page;
