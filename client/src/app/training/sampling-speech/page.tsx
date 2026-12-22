import { SamplingSpeech } from "@/app/training/sampling-speech/SamplingSpeech";
import { AuthGate } from "@/components/general/AuthGate";
import { ACCOUNT_TYPE_AUTHENTICATED } from "@/constants";

export const metadata = {
  title: "Census | Say the sampling speech",
};

// finishing is recorded on the account (#969), so sign in first
const SamplingSpeechPage = () => (
  <AuthGate accountTypeToCheck={ACCOUNT_TYPE_AUTHENTICATED}>
    <SamplingSpeech />
  </AuthGate>
);

export default SamplingSpeechPage;
