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
import useSWR from "swr";

import { SnackbarText } from "@/components/general/SnackbarText";
import type { IResShiftChecklist } from "@/components/types/checklists";
import { fetcherGet, fetcherTrigger } from "@/utils/fetcher";

const withTick = (
  data: IResShiftChecklist,
  list: string,
  text: string,
  ticked: boolean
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
              i.text === text ? { at: null, by: null, text, ticked } : i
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
  if (!data?.lists.length) return null;

  const tick = async (list: string, item: string, ticked: boolean) => {
    mutate(withTick(data, list, item, ticked), { revalidate: false });
    try {
      await fetcherTrigger(url, {
        arg: { body: { item, list, ticked }, method: "PUT" },
      });
    } catch (error) {
      enqueueSnackbar(
        <SnackbarText>
          Not saved: {error instanceof Error ? error.message : "no connection"}
        </SnackbarText>,
        { variant: "error" }
      );
    }
    mutate();
  };

  return (
    <Stack spacing={1} sx={{ mb: 2 }}>
      {data.lists.map((list) => {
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
                              tick(list.key, item.text, event.target.checked)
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
                          {item.by}, {item.at}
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
