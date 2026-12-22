// Unchecking someone is easy to do by accident on a tablet, so ask first.
// Returns true when the toggle should go ahead (checking in never asks).
export const confirmUncheckIn = (
  isCheckedIn: boolean,
  playaName: string,
  worldName: string,
  positionName: string
) =>
  isCheckedIn ||
  window.confirm(
    `Undo check-in for ${playaName} "${worldName}" (${positionName})?`
  );

// #982: what to say when a tap didn't save. fetch() rejects with a TypeError
// when there is no connection.
export const checkInNotSaved = (
  error: Error,
  isCheckedIn: boolean,
  playaName: string,
  worldName: string
) =>
  `Not saved (${error instanceof TypeError ? "no connection" : error.message}). ${playaName} "${worldName}" still shows as ${isCheckedIn ? "not checked in" : "checked in"}. Tap again to retry.`;
