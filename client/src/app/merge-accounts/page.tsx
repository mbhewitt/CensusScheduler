import { MergeAccounts } from "@/app/merge-accounts/MergeAccounts";
import { AuthGate } from "@/components/general/AuthGate";
import { ACCOUNT_TYPE_SUPER_ADMIN } from "@/constants";

export const metadata = {
  title: "Census | Merge accounts",
};
const MergeAccountsPage = () => {
  // render
  // ------------------------------------------------------------
  return (
    <AuthGate accountTypeToCheck={ACCOUNT_TYPE_SUPER_ADMIN}>
      <MergeAccounts />
    </AuthGate>
  );
};

export default MergeAccountsPage;
