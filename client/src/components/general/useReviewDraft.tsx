import { Alert, Button } from "@mui/material";
import { useCallback, useEffect, useRef, useState } from "react";
import type { UseFormSetValue, UseFormWatch } from "react-hook-form";

interface IReview {
  notes: string;
  rating: null | number;
}

// UX-08: the review dialog's text is saved for its author on the server as it
// is typed, and put back when they open the same review again. Never in the
// browser: the tablet is shared.
export const useReviewDraft = ({
  isOpen,
  onDiscard,
  setValue,
  shiftboardId,
  timePositionId,
  watch,
}: {
  isOpen: boolean;
  onDiscard: () => void;
  setValue: UseFormSetValue<IReview>;
  shiftboardId: number;
  timePositionId: number;
  watch: UseFormWatch<IReview>;
}) => {
  const [isRestored, setIsRestored] = useState(false);
  const pending = useRef<IReview | null>(null); // typed, not yet sent
  const hasTyped = useRef(false);
  const queue = useRef<Promise<unknown>>(Promise.resolve());

  // one request at a time, so a late save can't undo a delete
  const send = useCallback(
    (method: "DELETE" | "PUT", values?: IReview) => {
      queue.current = queue.current
        .then(() =>
          fetch("/api/review-drafts", {
            body: JSON.stringify({ shiftboardId, timePositionId, ...values }),
            keepalive: true,
            method,
          })
        )
        .catch(() => {}); // offline: the dialog still holds the text
    },
    [shiftboardId, timePositionId]
  );

  useEffect(() => {
    if (!isOpen) return;
    let isStale = false;
    hasTyped.current = false;
    setIsRestored(false);
    fetch(
      `/api/review-drafts?shiftboardId=${shiftboardId}&timePositionId=${timePositionId}`
    )
      .then((res) => (res.ok ? res.json() : null))
      .then((body) => {
        if (isStale || hasTyped.current || !body?.draft) return;
        setValue("notes", body.draft.notes);
        setValue("rating", body.draft.rating);
        setIsRestored(true);
      })
      .catch(() => {});
    return () => {
      isStale = true;
    };
  }, [isOpen, setValue, shiftboardId, timePositionId]);

  useEffect(() => {
    if (!isOpen) return;
    let timer: ReturnType<typeof setTimeout>;
    const flush = () => {
      if (pending.current) send("PUT", pending.current);
      pending.current = null;
    };
    const subscription = watch((values, { type }) => {
      if (type !== "change") return; // only what the person did
      hasTyped.current = true;
      pending.current = {
        notes: values.notes ?? "",
        rating: values.rating == null ? null : Number(values.rating),
      };
      clearTimeout(timer);
      timer = setTimeout(flush, 800);
    });
    return () => {
      subscription.unsubscribe();
      clearTimeout(timer);
      flush();
    };
  }, [isOpen, send, watch]);

  // saved, or thrown away on purpose
  const forget = () => {
    pending.current = null;
    setIsRestored(false);
    send("DELETE");
  };

  return {
    banner: isRestored && (
      <Alert
        action={
          <Button
            color="inherit"
            onClick={() => {
              forget();
              onDiscard();
            }}
            size="small"
            sx={{ whiteSpace: "nowrap" }}
          >
            Discard draft
          </Button>
        }
        severity="info"
        sx={{ mb: 2 }}
      >
        This is what you typed before. It isn&apos;t saved yet.
      </Alert>
    ),
    forget,
  };
};
