import { AppRouterInstance } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { OptionsObject, SnackbarKey, SnackbarMessage } from "notistack";
import { Dispatch } from "react";

import { SnackbarText } from "@/components/general/SnackbarText";
import { DEVELOPER_MODE_RESET, SESSION_SIGN_OUT } from "@/constants";
import { IDeveloperModeAction } from "@/state/developer-mode/reducer";
import { ISessionAction } from "@/state/session/reducer";
import { resetFilterList } from "@/utils/resetFilterList";
import { endServerSession } from "@/utils/signOutStatus";

export const signOut = async (
  developerModeDispatch: Dispatch<IDeveloperModeAction>,
  enqueueSnackbar: (
    message: SnackbarMessage,
    options?: OptionsObject | undefined
  ) => SnackbarKey,
  isAuthenticated: boolean,
  playaName: string,
  router: AppRouterInstance,
  sessionDispatch: Dispatch<ISessionAction>,
  worldName: string
) => {
  if (isAuthenticated) {
    // SignOutUnfinished covers the screen while we wait for the server
    const isEnded = await endServerSession();

    // what this device holds goes either way
    developerModeDispatch({
      type: DEVELOPER_MODE_RESET,
    });
    sessionDispatch({
      type: SESSION_SIGN_OUT,
    });
    resetFilterList();

    // not ended: that screen stays, with a retry
    if (!isEnded) return;

    enqueueSnackbar(
      <SnackbarText>
        <strong>
          {playaName} &quot;{worldName}&quot;
        </strong>{" "}
        has signed out
      </SnackbarText>,
      {
        variant: "success",
      }
    );
    router.push("/sign-in");
  }
};
