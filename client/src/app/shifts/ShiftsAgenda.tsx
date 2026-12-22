"use client";

import { useContext, useState } from "react";

import { Shifts } from "@/app/shifts/Shifts";
import { Schedule } from "@/app/volunteers/[shiftboardId]/schedule/Schedule";
import { useIsOnPlaya } from "@/hooks/useIsOnPlaya";
import { DeveloperModeContext } from "@/state/developer-mode/context";
import { SessionContext } from "@/state/session/context";
import { checkIsSuperAdmin } from "@/utils/checkIsRoleExist";

// ponytail: the agenda IS the Shifts page now (the "My Shifts" flip). Schedule
// was already built to handle both a signed-out walk-up (shiftboardId 0 →
// browse-only) and a signed-in volunteer (personal shifts + eligibility), so
// /shifts just feeds it the session id.
export const ShiftsAgenda = () => {
  const {
    developerModeState: { accountType },
  } = useContext(DeveloperModeContext);
  const {
    sessionState: {
      user: { roleList, shiftboardId },
    },
  } = useContext(SessionContext);
  const isOnPlaya = useIsOnPlaya();
  const [isTable, setIsTable] = useState(false);

  // #481 (Mew 2026-07-05): the old table, with its spreadsheet download, for
  // super admins only and never on playa (shared tablets should not collect
  // files)
  const canTable =
    isOnPlaya === false && checkIsSuperAdmin(accountType, roleList);

  if (canTable && isTable) {
    return <Shifts onCardView={() => setIsTable(false)} />;
  }
  return (
    <Schedule
      onTableView={canTable ? () => setIsTable(true) : undefined}
      shiftboardId={shiftboardId}
    />
  );
};
