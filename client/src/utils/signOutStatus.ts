"use client";

import { useSyncExternalStore } from "react";

// "sending" while the server has not answered a sign-out, "failed" when it did
// not end the session. The stored flag outlives a reload, so the next person at
// a shared device cannot walk past an unfinished sign-out.
type SignOutStatus = "sending" | "failed" | null;

const KEY = "signOutUnfinished";
const listeners = new Set<() => void>();
let status: SignOutStatus | undefined; // undefined until the flag is read

const read = () => {
  if (status === undefined) {
    try {
      status = localStorage.getItem(KEY) ? "failed" : null;
    } catch {
      status = null;
    }
  }
  return status;
};

const write = (next: SignOutStatus) => {
  status = next;
  try {
    if (next) localStorage.setItem(KEY, "1");
    else localStorage.removeItem(KEY);
  } catch {
    // no storage: the screen still shows until the page is reloaded
  }
  listeners.forEach((listener) => listener());
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const useSignOutStatus = () =>
  useSyncExternalStore(subscribe, read, () => null);

// true once the server has ended the session
export const endServerSession = async () => {
  write("sending");
  let isEnded = false;
  try {
    const res = await fetch("/api/auth/sign-out", {
      credentials: "same-origin",
      method: "POST",
      signal: AbortSignal.timeout?.(10_000),
    });
    isEnded = res.ok;
  } catch {
    // offline or timed out: the cookie may still be there
  }
  write(isEnded ? null : "failed");
  return isEnded;
};
