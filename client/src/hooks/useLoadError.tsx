import { useSnackbar } from "notistack";
import { useEffect } from "react";

import { SnackbarText } from "@/components/general/SnackbarText";
import { hasNothingToShow, ILoad, isStale } from "@/utils/staleLoad";

const KEY = "could-not-refresh";

// Takes one [error, data] pair per read. True = show the error in place of the
// page or pop-up. A failed refresh of something already on screen raises one
// note instead, which stays until a refresh works.
export const useLoadError = (...loads: ILoad[]) => {
  const { closeSnackbar, enqueueSnackbar } = useSnackbar();
  const stale = isStale(loads);

  useEffect(() => {
    if (!stale) return;
    enqueueSnackbar(
      <SnackbarText>Could not refresh. This is what last loaded.</SnackbarText>,
      { key: KEY, persist: true, preventDuplicate: true, variant: "warning" }
    );
    // ponytail: one shared note, so with two stale reads the first to recover
    // closes it; count them here if that ever matters
    return () => closeSnackbar(KEY);
  }, [closeSnackbar, enqueueSnackbar, stale]);

  return hasNothingToShow(loads);
};
