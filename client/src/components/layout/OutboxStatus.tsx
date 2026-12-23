"use client";

import { Alert, Button, Stack } from "@mui/material";
import { useSnackbar } from "notistack";
import { useContext, useEffect, useRef, useSyncExternalStore } from "react";
import { useSWRConfig } from "swr";

import { SnackbarText } from "@/components/general/SnackbarText";
import { SessionContext } from "@/state/session/context";
import {
  deleteEntry,
  flush,
  getOutbox,
  openOutbox,
  subscribe,
} from "@/utils/outbox";

// #746: says what is still only on this tablet, and sends it when it can
export const OutboxStatus = () => {
  const {
    sessionState: {
      settings: { isAuthenticated },
      user: { shiftboardId },
    },
  } = useContext(SessionContext);
  const { entries, isStored, isStuck, others, unreadable } =
    useSyncExternalStore(subscribe, getOutbox, getOutbox);
  const { enqueueSnackbar } = useSnackbar();
  const wasStuck = useRef(false);
  const { mutate } = useSWRConfig();
  const had = useRef(0);

  useEffect(() => {
    openOutbox(isAuthenticated ? shiftboardId : 0);
  }, [isAuthenticated, shiftboardId]);

  useEffect(() => {
    const retry = () => void flush();
    window.addEventListener("online", retry);
    document.addEventListener("visibilitychange", retry);
    const timer = setInterval(retry, 20_000);
    return () => {
      window.removeEventListener("online", retry);
      document.removeEventListener("visibilitychange", retry);
      clearInterval(timer);
    };
  }, []);

  const refused = entries.filter((e) => e.error);
  const waiting = entries.length - refused.length;

  // something left this tablet: show it in the roster and note lists
  useEffect(() => {
    if (isAuthenticated && entries.length < had.current)
      mutate(
        (key) => typeof key === "string" && key.startsWith("/api/shifts/")
      );
    had.current = entries.length;
  }, [entries.length, isAuthenticated, mutate]);

  useEffect(() => {
    if (isStuck) wasStuck.current = true;
    if (isStuck || entries.length || !wasStuck.current) return;
    // remembered until the last one goes, not just until the first
    wasStuck.current = false;
    if (isAuthenticated)
      enqueueSnackbar(
        <SnackbarText>
          All sent: nothing is left only on this tablet.
        </SnackbarText>,
        { variant: "success" }
      );
  }, [entries.length, enqueueSnackbar, isAuthenticated, isStuck]);

  if (!(isStuck && waiting) && !refused.length && !others && !unreadable)
    return null;

  return (
    <Stack aria-live="polite" spacing={0.5}>
      {isStuck && waiting > 0 && (
        <Alert
          action={
            <Button color="inherit" onClick={() => flush()}>
              Send now
            </Button>
          }
          severity="warning"
        >
          {waiting} saved on this tablet, not sent yet.
          {isStored
            ? " They send by themselves when the server can be reached."
            : " Keep this page open: this tablet cannot store them."}
        </Alert>
      )}
      {refused.map((e) => (
        <Alert
          action={
            <>
              <Button color="inherit" onClick={() => flush(true)}>
                Try again
              </Button>
              <Button
                color="inherit"
                onClick={() => {
                  if (window.confirm(`Delete this ${e.label}? It was not sent.`))
                    deleteEntry(e.id);
                }}
              >
                Delete
              </Button>
            </>
          }
          key={e.id}
          severity="error"
        >
          Not sent: {e.label}. {e.error}
        </Alert>
      ))}
      {others > 0 && (
        <Alert severity="info">
          {others} saved on this tablet by someone else or before you signed
          in. Each is sent when its writer signs in here.
        </Alert>
      )}
      {unreadable > 0 && (
        <Alert severity="error">
          {unreadable} saved on this tablet cannot be opened. Tell a
          coordinator.
        </Alert>
      )}
    </Stack>
  );
};
