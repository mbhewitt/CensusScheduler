import { FindPerson } from "@/app/find-person/FindPerson";
import { AuthGate } from "@/components/general/AuthGate";
import { ACCOUNT_TYPE_SUPER_ADMIN } from "@/constants";

export const metadata = {
  title: "Census | Find a person",
};

// UX-21: Admins, and whoever may see reviews (VolunteerCoordinators, Managers)
const FindPersonPage = () => (
  <AuthGate
    accountTypeToCheck={ACCOUNT_TYPE_SUPER_ADMIN}
    permission="reviews:view"
  >
    <FindPerson />
  </AuthGate>
);

export default FindPersonPage;
