import { DataBeastTour } from "@/app/training/databeast-tour/DataBeastTour";
import { AuthGate } from "@/components/general/AuthGate";
import { ACCOUNT_TYPE_AUTHENTICATED } from "@/constants";

export const metadata = {
  title: "Census | DataBeast walk-through",
};

// progress is saved to the account (#959), so sign in first
const DataBeastTourPage = () => (
  <AuthGate accountTypeToCheck={ACCOUNT_TYPE_AUTHENTICATED}>
    <DataBeastTour />
  </AuthGate>
);

export default DataBeastTourPage;
