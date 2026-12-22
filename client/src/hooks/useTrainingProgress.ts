import { useContext, useEffect, useState } from "react";
import useSWR from "swr";

import { SessionContext } from "@/state/session/context";
import { fetcherGet } from "@/utils/fetcher";

// #954: pages done in a course. Signed in, the server keeps it (and checks
// the order); signed out it lasts for this visit only (sessionStorage).
// The browser copy is per person: Lab tablets are shared, and one person's
// pages must not look read to the next (the server would refuse to go on).
export const useTrainingProgress = (course: string) => {
  const { data, mutate } = useSWR<{ completed: boolean; done: number[] }>(
    `/api/training/progress?course=${course}`,
    fetcherGet
  );
  const {
    sessionState: {
      user: { shiftboardId },
    },
  } = useContext(SessionContext);
  const key = `census-training-done:${course}:${shiftboardId || 0}`;
  const [local, setLocal] = useState<number[]>([]);
  useEffect(() => {
    try {
      setLocal(JSON.parse(sessionStorage.getItem(key) ?? "[]"));
    } catch {
      setLocal([]);
      // private mode etc.: progress lasts until the page reloads
    }
  }, [key]);
  const done = new Set([...(data?.done ?? []), ...local]);

  const markDone = async (pageId: number, { quiz = false } = {}) => {
    if (done.has(pageId)) return;
    const next = [...local, pageId];
    setLocal(next);
    try {
      sessionStorage.setItem(key, JSON.stringify(next));
    } catch {
      // as above
    }
    // a passed quiz is already recorded by /api/training/quiz
    if (!quiz)
      await fetch("/api/training/progress", {
        body: JSON.stringify({ course, pageId }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      }).catch(() => undefined);
    mutate();
  };

  return { completed: !!data?.completed, done, loaded: !!data, markDone };
};
