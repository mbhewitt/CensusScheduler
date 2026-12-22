"use client";

import { usePathname, useRouter } from "next/navigation";
import { useContext, useEffect } from "react";

import { Container, Typography } from "@mui/material";

import { Loading } from "@/components/general/Loading";
import { usePermissions } from "@/hooks/usePermissions";
import type { Permission } from "@/lib/permissions.logic";
import {
  ACCOUNT_TYPE_ADMIN,
  ACCOUNT_TYPE_AUTHENTICATED,
  ACCOUNT_TYPE_SUPER_ADMIN,
} from "@/constants";
import { DeveloperModeContext } from "@/state/developer-mode/context";
import { SessionContext } from "@/state/session/context";
import {
  checkIsAdmin,
  checkIsAuthenticated,
  checkIsSuperAdmin,
} from "@/utils/checkIsRoleExist";
import { useSignOutStatus } from "@/utils/signOutStatus";

interface IAuthGateProps {
  accountTypeToCheck: string;
  children: React.ReactNode;
  // #940: holding this permission also lets them in (e.g. ShiftEditor)
  permission?: Permission;
}

export const AuthGate = ({
  accountTypeToCheck,
  children,
  permission,
}: IAuthGateProps) => {
  // context
  // ------------------------------------------------------------
  const {
    developerModeState: { accountType },
  } = useContext(DeveloperModeContext);
  const {
    isHydrated,
    sessionState: {
      settings: { isAuthenticated: isAuthenticatedSession },
      user: { roleList },
    },
  } = useContext(SessionContext);

  // other hooks
  // ------------------------------------------------------------
  const pathname = usePathname();
  const router = useRouter();

  // logic
  // ------------------------------------------------------------
  let isAuthorized = false;

  switch (accountTypeToCheck) {
    case ACCOUNT_TYPE_SUPER_ADMIN:
      isAuthorized = checkIsSuperAdmin(accountType, roleList);
      break;
    case ACCOUNT_TYPE_ADMIN:
      isAuthorized = checkIsAdmin(accountType, roleList);
      break;
    case ACCOUNT_TYPE_AUTHENTICATED:
      isAuthorized = checkIsAuthenticated(accountType, isAuthenticatedSession);
      break;
    default:
  }
  const permissions = usePermissions(Boolean(permission));
  if (permission && permissions?.has(permission)) isAuthorized = true;
  const isCheckingPermission = Boolean(permission) && !permissions;
  // leaving the page now could drop the person off the sign-out screen
  const signOutStatus = useSignOutStatus();

  // determine if user has any session at all
  // ------------------------------------------------------------
  const hasSession = isAuthenticatedSession;

  // redirect users without a session to sign-in with a return URL
  // users with a session but insufficient role see a fallback instead
  // ------------------------------------------------------------
  useEffect(() => {
    // before hydration a signed-in user still reads signed-out; redirecting
    // then bounced every full page load through /sign-in and back
    if (signOutStatus) return;
    if (isHydrated && !isAuthorized && !hasSession && !isCheckingPermission) {
      if (pathname) {
        // keep ?query and #hash (e.g. #profile opens the pop-up, #814)
        const returnTo = encodeURIComponent(
          pathname + window.location.search + window.location.hash
        );
        router.replace(`/sign-in?returnTo=${returnTo}`);
      } else {
        router.replace("/sign-in");
      }
    }
  }, [
    isAuthorized,
    isCheckingPermission,
    isHydrated,
    hasSession,
    pathname,
    router,
    signOutStatus,
  ]);

  // render
  // ------------------------------------------------------------
  if (isAuthorized) {
    return <>{children}</>;
  }
  if (hasSession && isCheckingPermission) return <Loading />;

  if (hasSession) {
    return (
      <Container
        component="main"
        sx={{
          alignItems: "center",
          display: "flex",
          justifyContent: "center",
          mt: 4,
        }}
      >
        <Typography>
          You don&apos;t have permission to view this page.
        </Typography>
      </Container>
    );
  }

  return <Loading />;
};
