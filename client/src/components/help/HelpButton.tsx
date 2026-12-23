"use client";

import {
  ArrowBack as ArrowBackIcon,
  Close as CloseIcon,
  ExpandMore as ExpandMoreIcon,
  HelpOutline as HelpOutlineIcon,
} from "@mui/icons-material";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Link,
  Stack,
  SxProps,
  Theme,
  Typography,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import { usePathname } from "next/navigation";
import { useContext, useEffect, useRef, useState } from "react";
import useSWR from "swr";

import { EditHelpButton, HelpBlocks } from "@/components/help/HelpBlocks";
import { useHelpLinks } from "@/components/help/helpLinks";
import { helpHref } from "@/help/markdown";
import type { IResHelp } from "@/help/types";
import { SessionContext } from "@/state/session/context";
import { fetcherGet } from "@/utils/fetcher";

export interface IHelpSubject {
  name: string;
  isSelf: boolean;
  // what the dialog writes to
  changes: "record" | "schedule";
}

interface IHelpButtonProps {
  // the dialog or pop-up the button sits in; absent = the page itself
  dialog?: string;
  // the person chosen in that dialog, so help can say whose record it changes
  subject?: null | IHelpSubject;
  sx?: SxProps<Theme>;
}

// The "?" (#440): top right of every page and of dialogs. It opens the help
// for what is on screen, over it, so nothing typed or filtered is lost.
export const HelpButton = ({ dialog, subject, sx }: IHelpButtonProps) => {
  const [isOpen, setIsOpen] = useState(false);
  // a topic followed from a link inside the help
  const [reading, setReading] = useState<null | string>(null);
  const [isEditing, setIsEditing] = useState(false);
  const {
    sessionState: {
      user: { shiftboardId },
    },
  } = useContext(SessionContext);
  const pathname = usePathname();
  const theme = useTheme();
  const isPhone = useMediaQuery(theme.breakpoints.down("sm"));

  // someone else signs in (shared tablet) or the page changes: close
  useEffect(() => {
    setIsOpen(false);
    setReading(null);
    setIsEditing(false);
  }, [pathname, shiftboardId]);

  // anything typed on this screen since it opened would be lost by leaving
  const typed = useRef(false);
  useEffect(() => {
    typed.current = false;
    const note = (event: Event) => {
      if (!(event.target as HTMLElement).closest("[data-help]"))
        typed.current = true;
    };
    document.addEventListener("input", note, true);
    return () => document.removeEventListener("input", note, true);
  }, [pathname]);

  const params = new URLSearchParams(
    reading
      ? { topic: reading }
      : { path: pathname ?? "/", ...(dialog ? { dialog } : {}) }
  );
  if (isPhone) params.set("narrow", "1");
  // keyed by person too, so nobody is shown what was fetched for another
  const { data, error, mutate } = useSWR<IResHelp>(
    isOpen ? [`/api/help?${params}`, shiftboardId] : null,
    ([url]: [string]) => fetcherGet(url)
  );

  const close = () => {
    setIsOpen(false);
    setReading(null);
    setIsEditing(false);
  };
  const onLink = useHelpLinks({
    leaving: () => {
      const risky = Boolean(dialog) || typed.current;
      if (
        risky &&
        !window.confirm(
          "Leave this screen? What you typed or picked and have not saved will be lost."
        )
      )
        return false;
      close();
      return true;
    },
    read: setReading,
  });

  const [first, ...rest] = data?.topics ?? [];
  const title = first ? `Help: ${first.title}` : "Help";

  return (
    <>
      <IconButton
        aria-label={dialog ? "Help for this window" : "Help for this screen"}
        color="inherit"
        onClick={() => setIsOpen(true)}
        sx={sx}
      >
        <HelpOutlineIcon />
      </IconButton>
      <Dialog
        data-help
        fullScreen={isPhone}
        fullWidth
        maxWidth={isEditing ? "md" : "sm"}
        // a stray tap outside must not throw away words being typed
        onClose={isEditing ? undefined : close}
        open={isOpen}
        scroll="paper"
      >
        <Stack alignItems="center" direction="row">
          <DialogTitle sx={{ flex: 1, minWidth: 0 }}>{title}</DialogTitle>
          <IconButton aria-label="Close" onClick={close} sx={{ mr: 1 }}>
            <CloseIcon />
          </IconButton>
        </Stack>
        <DialogContent dividers onClickCapture={onLink}>
          {reading && (
            <Button
              onClick={() => setReading(null)}
              startIcon={<ArrowBackIcon />}
              sx={{ mb: 1 }}
            >
              Back
            </Button>
          )}
          {!reading && subject && (
            <Alert
              severity={subject.isSelf ? "info" : "warning"}
              sx={{ mb: 2 }}
            >
              {subject.isSelf
                ? `This window is about your own ${subject.changes}: ${subject.name}.`
                : `This window is about ${subject.name}. That is not you: you are changing their ${subject.changes}, not yours.`}
            </Alert>
          )}
          <EditHelpButton
            isEditing={isEditing}
            onChange={(next) => {
              setIsEditing(next);
              // show what was just published
              if (!next) mutate();
            }}
            topics={data?.topics}
          />
          {!reading && data?.otherRecord && (
            <Alert severity="warning" sx={{ mb: 2 }}>
              This page is {data.otherRecord}&apos;s record, not yours.
            </Alert>
          )}
          {error ? (
            <Alert
              action={
                <Button color="inherit" onClick={() => mutate()} size="small">
                  Retry
                </Button>
              }
              severity="error"
            >
              Help did not load. Check that this device is still connected to
              Census.
            </Alert>
          ) : !data ? (
            <Box sx={{ textAlign: "center" }}>
              <CircularProgress aria-label="Loading help" />
            </Box>
          ) : !first ? (
            <Typography>There is no help here for your account.</Typography>
          ) : (
            <>
              <HelpBlocks isEditing={isEditing} topic={first} />
              {first.related.length > 0 && (
                <Box sx={{ mt: 2 }}>
                  <Typography sx={{ fontWeight: 700 }}>Related help</Typography>
                  {first.related.map((t) => (
                    <Typography key={t.id}>
                      <Link href={helpHref(t.id)}>{t.title}</Link>
                    </Typography>
                  ))}
                </Box>
              )}
              {rest.length > 0 && (
                <Box sx={{ mt: 2 }}>
                  {rest.map((topic) => (
                    <Accordion disableGutters key={topic.id} variant="outlined">
                      <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                        <Typography sx={{ fontWeight: 700 }}>
                          {topic.title}
                        </Typography>
                      </AccordionSummary>
                      <AccordionDetails>
                        <HelpBlocks isEditing={isEditing} topic={topic} />
                      </AccordionDetails>
                    </Accordion>
                  ))}
                </Box>
              )}
            </>
          )}
        </DialogContent>
        <DialogActions
          onClickCapture={onLink}
          sx={{ justifyContent: "space-between" }}
        >
          <Button href="/help">All help topics</Button>
          <Button onClick={close} variant="contained">
            Close help
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};
