"use client";

import {
  Checklist as ChecklistIcon,
  ExpandMore as ExpandMoreIcon,
} from "@mui/icons-material";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Checkbox,
  FormControlLabel,
  Stack,
  Typography,
} from "@mui/material";
import dayjs from "dayjs";
import { useSnackbar } from "notistack";
import { useSyncExternalStore } from "react";
import useSWR from "swr";

import { SnackbarText } from "@/components/general/SnackbarText";
import type { IResShiftChecklist } from "@/components/types/checklists";
import { fetcherGet } from "@/utils/fetcher";
import { getOutbox, send, subscribe } from "@/utils/outbox";

interface ITick {
  item: string;
  list: string;
  ticked: boolean;
}

const withTick = (
  data: IResShiftChecklist,
  { item, list, ticked }: ITick,
  by: null | string = null
): IResShiftChecklist => ({
  ...data,
  lists: data.lists.map((l) =>
    l.key !== list
      ? l
      : {
          ...l,
          sections: l.sections.map((s) => ({
            ...s,
            items: s.items.map((i) =>
              i.text === item ? { at: null, by, text: item, ticked } : i
            ),
          })),
        }
  ),
});

// #745: the shift's checklists. Shows only to whoever the API gives a list
// (leads, coordinators, the shift's driver).
export const ShiftChecklist = ({ timeId }: { timeId: number }) => {
  const url = `/api/shifts/${timeId}/checklist`;
  const { data, mutate } = useSWR<IResShiftChecklist>(url, fetcherGet);
  const { enqueueSnackbar } = useSnackbar();
  const { entries } = useSyncExternalStore(subscribe, getOutbox, getOutbox);
  if (!data?.lists.length) return null;

  // ticks still only on this tablet show as ticked, and say so
  const shown = entries
    .filter((e) => e.url === url)
    .reduce((d, e) => withTick(d, e.body as ITick, "Not sent yet"), data);

  const tick = async (body: ITick) => {
    mutate(withTick(data, body), { revalidate: false });
    try {
      await send({
        body,
        id: `tick-${timeId}-${body.list}-${body.item}`,
        label: "checklist step",
        method: "PUT",
        url,
      });
    } catch (error) {
      enqueueSnackbar(
        <SnackbarText>
          Not saved: {error instanceof Error ? error.message : "refused"}
        </SnackbarText>,
        { variant: "error" }
      );
    }
    mutate();
  };

  return (
    <Stack spacing={1} sx={{ mb: 2 }}>
      {shown.lists.map((list) => {
        const items = list.sections.flatMap((s) => s.items);
        const last = data.previous?.lists.find((l) => l.label === list.label);
        return (
          <Accordion disableGutters key={list.key} variant="outlined">
            <AccordionSummary
              expandIcon={<ExpandMoreIcon />}
              sx={{ minHeight: 56 }}
            >
              <ChecklistIcon sx={{ mr: 1 }} />
              <Typography component="h2" variant="h6">
                {list.label} checklist ({items.filter((i) => i.ticked).length} of{" "}
                {items.length})
              </Typography>
            </AccordionSummary>
            <AccordionDetails>
              {last && data.previous && (
                <Box sx={{ mb: 2 }}>
                  <Typography color="text.secondary" variant="body2">
                    Last time ({dayjs(data.previous.startTime).format("ddd MMM D, HH:mm")}):{" "}
                    {last.done} of {last.total} ticked.
                  </Typography>
                  {/* closed: the list can be most of the checklist */}
                  {last.done > 0 && last.missed.length > 0 && (
                    <Typography
                      color="text.secondary"
                      component="details"
                      variant="body2"
                    >
                      <Box
                        component="summary"
                        sx={{ cursor: "pointer", py: 1.5 }}
                      >
                        {last.missed.length === 1
                          ? "1 step"
                          : `${last.missed.length} steps`}{" "}
                        not ticked
                      </Box>
                      <ul>
                        {last.missed.map((text) => (
                          <li key={text}>{text}</li>
                        ))}
                      </ul>
                    </Typography>
                  )}
                </Box>
              )}
              {list.sections.map((section) => (
                <Box key={section.title} sx={{ mb: 2 }}>
                  {section.title && (
                    <Typography component="h3" sx={{ fontWeight: 700 }}>
                      {section.title}
                    </Typography>
                  )}
                  {section.items.map((item) => (
                    <Box key={item.text}>
                      <FormControlLabel
                        control={
                          <Checkbox
                            checked={item.ticked}
                            color="secondary"
                            onChange={(event) =>
                              tick({
                                item: item.text,
                                list: list.key,
                                ticked: event.target.checked,
                              })
                            }
                          />
                        }
                        label={item.text}
                        sx={{ alignItems: "flex-start", minHeight: 48 }}
                      />
                      {item.by && (
                        <Typography
                          color="text.secondary"
                          display="block"
                          sx={{ mt: -1, pl: 4 }}
                          variant="caption"
                        >
                          {[item.by, item.at].filter(Boolean).join(", ")}
                        </Typography>
                      )}
                    </Box>
                  ))}
                </Box>
              ))}
            </AccordionDetails>
          </Accordion>
        );
      })}
    </Stack>
  );
};
