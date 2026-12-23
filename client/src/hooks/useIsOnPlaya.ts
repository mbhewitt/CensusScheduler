"use client";

import { useContext } from "react";

import type { IResVolunteerRoleItem } from "@/components/types/volunteers";
import { ROLE_SUPER_ADMIN_ID } from "@/constants";
import { useDeviceProvisioned } from "@/hooks/useDeviceProvisioned";
import { DeveloperModeContext } from "@/state/developer-mode/context";
import { SessionContext } from "@/state/session/context";

// #645: is the Developer mode "On-playa preview" switch in effect? Only for a
// super admin by their real roles, whatever account type they are mocking.
export const isPreviewAllowed = (
  isEnabled: boolean | undefined,
  roleList: IResVolunteerRoleItem[]
) =>
  Boolean(isEnabled) &&
  roleList.some(({ id }) => id === ROLE_SUPER_ADMIN_ID);

export const useOnPlayaPreview = () => {
  const {
    developerModeState: { onPlayaPreview },
  } = useContext(DeveloperModeContext);
  const {
    sessionState: {
      user: { roleList },
    },
  } = useContext(SessionContext);
  // optional: state saved in this tab before the switch existed
  return isPreviewAllowed(onPlayaPreview?.isEnabled, roleList);
};

// Effective on-playa for the CLIENT: true on an on-playa build, or when this
// browser is a provisioned tablet — so a cloud/prod tablet gets the full
// on-playa experience (check-in, walk-up adds, shifts, on-playa copy). Returns
// `undefined` while the device check is in flight (build flag off only), so
// callers can hold off rendering on-playa-only affordances until it resolves.
// Server routes gate the same actions with isOnPlayaRequest (lib/onPlaya),
// which the #645 preview does not touch: it changes what is shown, only.
export const useIsOnPlaya = (): boolean | undefined => {
  const isProvisionedTablet = useDeviceProvisioned();
  const isPreview = useOnPlayaPreview();
  if (process.env.NEXT_PUBLIC_PIN_ENABLED !== "false" || isPreview) return true;
  return isProvisionedTablet;
};
