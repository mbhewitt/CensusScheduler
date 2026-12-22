"use client";

import { useCallback, useEffect, useState } from "react";

// A practice game's progress, saved to the account
// (/api/training/game/{module}, #911).
export const useGameProgress = <T>(module: string, fresh: () => T) => {
  const url = `/api/training/game/${module}`;
  const [state, setState] = useState<T | null>(null);
  const [completedAt, setCompletedAt] = useState<string | null>(null);
  const [error, setError] = useState<"load" | "save" | null>(null);

  useEffect(() => {
    fetch(url)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => {
        setCompletedAt(d.completedAt);
        setState(d.state ?? fresh());
      })
      .catch(() => setError("load"));
    // fresh is only the first-visit default
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url]);

  const save = useCallback(
    (next: T) => {
      setState(next);
      fetch(url, { body: JSON.stringify({ state: next }), method: "PUT" })
        .then((r) => (r.ok ? r.json() : Promise.reject()))
        .then((d) => {
          setCompletedAt(d.completedAt);
          setError(null);
        })
        .catch(() => setError("save"));
    },
    [url]
  );

  return { completedAt, error, save, state };
};
