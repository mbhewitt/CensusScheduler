"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useSnackbar } from "notistack";
import { useContext, useEffect, useRef } from "react";

import { Loading } from "@/components/general/Loading";
import { SnackbarText } from "@/components/general/SnackbarText";
import { SESSION_SIGN_IN } from "@/constants";
import { SessionContext } from "@/state/session/context";
import { safeReturnTo } from "@/utils/safeReturnTo";

export const AuthComplete = () => {
  // context
  // ------------------------------------------------------------
  const { sessionDispatch } = useContext(SessionContext);

  // other hooks
  // ------------------------------------------------------------
  const router = useRouter();
  const searchParams = useSearchParams();
  const { enqueueSnackbar } = useSnackbar();
  const hasProcessed = useRef(false);

  // hydrate session from OAuth callback data
  // ------------------------------------------------------------
  useEffect(() => {
    if (hasProcessed.current) return;
    hasProcessed.current = true;

    const dataParam = searchParams?.get("data");
    const returnTo = searchParams?.get("returnTo");

    if (!dataParam) {
      router.replace("/sign-in?error=missing_data");
      return;
    }

    try {
      const account = JSON.parse(decodeURIComponent(dataParam));

      sessionDispatch({
        payload: account,
        type: SESSION_SIGN_IN,
      });

      enqueueSnackbar(
        <SnackbarText>
          <strong>
            {account.playaName} &quot;{account.worldName}&quot;
          </strong>{" "}
          has signed in
        </SnackbarText>,
        {
          variant: "success",
        }
      );

      // #478: the history entry behind us is the Burner Profile login page, so
      // one stray "back" walks out of the app. On the first tap, add a second
      // copy of the current page to absorb it. It has to wait for a tap:
      // phone browsers skip history entries added without one.
      window.addEventListener(
        "click",
        () => window.history.pushState(window.history.state, ""),
        { capture: true, once: true }
      );

      // Guard against landing on another volunteer's page (see safeReturnTo).
      const target = safeReturnTo(returnTo, account.shiftboardId);
      // API routes (e.g. the Dust connect hop) need a real browser
      // navigation; the client router can't render them.
      if (target.startsWith("/api/")) window.location.replace(target);
      else router.replace(target);
    } catch {
      router.replace("/sign-in?error=invalid_data");
    }
  }, [enqueueSnackbar, router, searchParams, sessionDispatch]);

  // render
  // ------------------------------------------------------------
  return <Loading />;
};
