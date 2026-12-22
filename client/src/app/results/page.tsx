import { Suspense } from "react";

import { Results } from "@/app/results/Results";
import { AuthGate } from "@/components/general/AuthGate";
import { ACCOUNT_TYPE_AUTHENTICATED } from "@/constants";

export const metadata = {
  title: "Census | Results",
};

// #940 R9; each view's API decides what this person may see
const ResultsPage = () => (
  <AuthGate accountTypeToCheck={ACCOUNT_TYPE_AUTHENTICATED}>
    {/* useSearchParams (?view=) needs a Suspense boundary to build */}
    <Suspense>
      <Results />
    </Suspense>
  </AuthGate>
);

export default ResultsPage;
