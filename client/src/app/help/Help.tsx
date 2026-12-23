"use client";

import {
  ExpandMore as ExpandMoreIcon,
  Print as PrintIcon,
} from "@mui/icons-material";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Box,
  Button,
  CircularProgress,
  Container,
  GlobalStyles,
  Typography,
} from "@mui/material";
import { useCallback, useContext, useEffect, useState } from "react";
import { flushSync } from "react-dom";
import useSWR from "swr";

import { EditHelpButton, HelpBlocks } from "@/components/help/HelpBlocks";
import { useHelpLinks } from "@/components/help/helpLinks";
import { helpHref } from "@/help/markdown";
import { type IResHelp, type IResHelpTopic, TABLET_TASK } from "@/help/types";
import { useIsOnPlaya } from "@/hooks/useIsOnPlaya";
import { SessionContext } from "@/state/session/context";
import { fetcherGet } from "@/utils/fetcher";

// Every help topic this reader may see (#440), the same text the "?" shows,
// grouped by what they came to do. Printing gives the training manual (#827).
export const Help = () => {
  const {
    isHydrated,
    sessionState: {
      user: { shiftboardId },
    },
  } = useContext(SessionContext);
  // Keyed by person and by visit, and only once the session is restored, so
  // nothing fetched for an earlier reader (or an earlier visit) is ever reused.
  const [visit] = useState(() => Date.now());
  const { data, error, mutate } = useSWR<IResHelp>(
    isHydrated ? ["/api/help", shiftboardId, visit] : null,
    ([url]: [string]) => fetcherGet(url)
  );
  const [open, setOpen] = useState<string[]>([]);
  const [isPrinting, setIsPrinting] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  // printing one group only (the tablet guide)
  const [only, setOnly] = useState<null | string>(null);
  const isOnPlaya = useIsOnPlaya();

  const reveal = useCallback((id: string) => {
    if (!id) return;
    setOpen((ids) => (ids.includes(id) ? ids : [...ids, id]));
    requestAnimationFrame(() =>
      document.getElementById(id)?.scrollIntoView({ block: "start" })
    );
  }, []);
  // a followed link also goes in the address, so Back returns to it
  const onLink = useHelpLinks({
    read: (id) => {
      window.history.replaceState(null, "", helpHref(id));
      reveal(id);
    },
  });

  // arriving on /help#topic.id opens that topic. This must not write the
  // address: it runs again after a sign-out, and would cancel the move to
  // sign-in.
  const hasData = Boolean(data);
  useEffect(() => {
    if (!hasData) return;
    const fromHash = () => reveal(window.location.hash.slice(1));
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, [hasData, reveal]);

  // print, from the button or the browser's menu, with everything opened out
  useEffect(() => {
    const before = () => flushSync(() => setIsPrinting(true));
    const after = () => {
      setIsPrinting(false);
      setOnly(null);
    };
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => {
      window.removeEventListener("beforeprint", before);
      window.removeEventListener("afterprint", after);
    };
  }, []);

  const tasks = new Map<string, IResHelpTopic[]>();
  for (const topic of data?.topics ?? []) {
    tasks.set(topic.task, [...(tasks.get(topic.task) ?? []), topic]);
  }
  // on playa the tablets come first
  const groups = [...tasks]
    .filter(([task]) => !only || task === only)
    .sort(([a], [b]) =>
      isOnPlaya ? Number(b === TABLET_TASK) - Number(a === TABLET_TASK) : 0
    );

  return (
    <Container component="main" maxWidth="md" sx={{ py: 3 }}>
      <GlobalStyles
        styles={{
          "@media print": {
            "header, footer, main .MuiButton-root": {
              display: "none !important",
            },
          },
        }}
      />
      <Typography component="h1" variant="h4">
        Help
      </Typography>
      <Typography sx={{ mb: 1 }}>
        Find what you want to do and tap it. The <strong>?</strong> at the top
        of any screen opens the help for that screen.
      </Typography>
      <Button
        onClick={() => window.print()}
        startIcon={<PrintIcon />}
        sx={{ mb: 2 }}
        variant="outlined"
      >
        Print the whole manual
      </Button>
      {tasks.has(TABLET_TASK) && (
        <Button
          onClick={() => {
            flushSync(() => setOnly(TABLET_TASK));
            window.print();
          }}
          startIcon={<PrintIcon />}
          sx={{ mb: 2, ml: 1 }}
          variant="outlined"
        >
          Print the tablet guide
        </Button>
      )}
      {error && (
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
      )}
      {!data && !error && <CircularProgress aria-label="Loading help" />}
      <EditHelpButton
        isEditing={isEditing}
        onChange={(next) => {
          setIsEditing(next);
          if (!next) mutate();
        }}
        topics={data?.topics}
      />
      <Box onClickCapture={onLink}>
        {groups.map(([task, topics]) => (
          <Box component="section" key={task} sx={{ mb: 3 }}>
            <Typography component="h2" sx={{ mb: 1 }} variant="h5">
              {task}
            </Typography>
            {topics.map((topic) =>
              isPrinting ? (
                <Box key={topic.id} sx={{ mb: 2 }}>
                  <Typography component="h3" variant="h6">
                    {topic.title}
                  </Typography>
                  <HelpBlocks topic={topic} />
                </Box>
              ) : (
                <Accordion
                  disableGutters
                  expanded={open.includes(topic.id)}
                  id={topic.id}
                  key={topic.id}
                  onChange={(_event, isExpanded) =>
                    setOpen((ids) =>
                      isExpanded
                        ? [...ids, topic.id]
                        : ids.filter((id) => id !== topic.id)
                    )
                  }
                  // below the fixed top bar when a link scrolls here
                  sx={{ scrollMarginTop: 72 }}
                  slotProps={{ transition: { unmountOnExit: true } }}
                >
                  <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                    <Typography sx={{ fontWeight: 700 }}>
                      {topic.title}
                    </Typography>
                  </AccordionSummary>
                  <AccordionDetails>
                    <HelpBlocks isEditing={isEditing} topic={topic} />
                  </AccordionDetails>
                </Accordion>
              )
            )}
          </Box>
        ))}
      </Box>
    </Container>
  );
};
