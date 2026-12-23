import { HelpEditing } from "@/app/help-editing/HelpEditing";
import { AuthGate } from "@/components/general/AuthGate";
import { ACCOUNT_TYPE_AUTHENTICATED } from "@/constants";

export const metadata = {
  title: "Census | Help text",
};

// only content editors get anything here: the API enforces it
const HelpEditingPage = () => (
  <AuthGate accountTypeToCheck={ACCOUNT_TYPE_AUTHENTICATED}>
    <HelpEditing />
  </AuthGate>
);

export default HelpEditingPage;
