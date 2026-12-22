import { DataEntry } from "@/app/data-entry/DataEntry";
import { AuthGate } from "@/components/general/AuthGate";
import { ACCOUNT_TYPE_AUTHENTICATED } from "@/constants";

export const metadata = {
  title: "Census | Data entry",
};

// #734; the API decides who keys (data-entry laptops), fixes and views
const DataEntryPage = () => (
  <AuthGate accountTypeToCheck={ACCOUNT_TYPE_AUTHENTICATED}>
    <DataEntry />
  </AuthGate>
);

export default DataEntryPage;
