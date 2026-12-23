"use client";

import {
  ArrowBack as ArrowBackIcon,
  Close as CloseIcon,
} from "@mui/icons-material";
import { Button, IconButton, Paper } from "@mui/material";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import {
  forgetPlace,
  HELP_PLACE_EVENT,
  HELP_PLACE_KEY,
} from "@/components/help/helpLinks";

// "Back to where you were", after a help link took the reader to another
// screen. The address carries the page and its filters.
export const HelpReturn = () => {
  const pathname = usePathname();
  const router = useRouter();
  const [place, setPlace] = useState<null | string>(null);

  useEffect(() => {
    const read = () => {
      try {
        setPlace(sessionStorage.getItem(HELP_PLACE_KEY));
      } catch {
        setPlace(null);
      }
    };
    read();
    window.addEventListener(HELP_PLACE_EVENT, read);
    return () => window.removeEventListener(HELP_PLACE_EVENT, read);
  }, []);

  // arrived back by any route: the offer is used up
  const [left, setLeft] = useState(false);
  useEffect(() => {
    if (!place) {
      setLeft(false);
      return;
    }
    if (place.split("?")[0] !== pathname) setLeft(true);
    else if (left) forgetPlace();
  }, [left, pathname, place]);

  if (!place || !left || place.split("?")[0] === pathname) return null;
  return (
    <Paper
      elevation={6}
      sx={{
        "@media print": { display: "none" },
        bottom: 12,
        display: "flex",
        left: 12,
        position: "fixed",
        zIndex: (theme) => theme.zIndex.snackbar,
      }}
    >
      <Button
        onClick={() => {
          forgetPlace();
          router.push(place);
        }}
        startIcon={<ArrowBackIcon />}
      >
        Back to where you were
      </Button>
      <IconButton aria-label="Dismiss" onClick={forgetPlace} size="small">
        <CloseIcon fontSize="small" />
      </IconButton>
    </Paper>
  );
};
