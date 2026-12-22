"use client";

import { useParams } from "next/navigation";
import { useContext, useEffect } from "react";

import { SessionContext } from "@/state/session/context";

// /volunteers/[id]/account is the legacy URL. It opens the checklist page
// (#814), with the My profile pop-up over it when the id is your own.
// Client-side because a server redirect drops the #profile hash.
const AccountPage = () => {
  const shiftboardId = useParams<{ shiftboardId: string }>()?.shiftboardId;
  const {
    isHydrated,
    sessionState: { user },
  } = useContext(SessionContext);
  useEffect(() => {
    if (!isHydrated) return;
    // #440: the pop-up is always the reader's own; over somebody else's page
    // it read as theirs
    const own = Number(shiftboardId) === user.shiftboardId;
    window.location.replace(
      `/volunteers/${shiftboardId}/info${own ? "#profile" : ""}`
    );
  }, [isHydrated, shiftboardId, user.shiftboardId]);
  return null;
};

export default AccountPage;
