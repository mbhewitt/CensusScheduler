import { Suspense } from "react";

import { ShiftsAgenda } from "@/app/shifts/ShiftsAgenda";

export const metadata = {
  title: "Census | Shifts",
};
const ShiftsPage = () => {
  // render
  // ------------------------------------------------------------
  // Suspense: the agenda reads ?mine=1 (useSearchParams)
  return (
    <Suspense>
      <ShiftsAgenda />
    </Suspense>
  );
};

export default ShiftsPage;
