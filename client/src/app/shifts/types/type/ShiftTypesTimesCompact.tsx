import {
  Close as CloseIcon,
  Edit as EditIcon,
  ExpandMore as ExpandMoreIcon,
} from "@mui/icons-material";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Button,
  Chip,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";
import dayjs from "dayjs";
import type { FieldArrayWithId } from "react-hook-form";

import type { IFormValues } from "@/app/shifts/types/type";
import { formatDateName, formatTime } from "@/utils/formatDateTime";

type TTime = FieldArrayWithId<IFormValues, "timeList", "id">;

// UX-42 prototype (?preview=compact): one row per time that opens, in place of
// a full set of cards per time. Editing uses the same dialogs.
export const ShiftTypesTimesCompact = ({
  dateNameMap,
  onEdit,
  onRemove,
  times,
}: {
  dateNameMap: { [key: string]: string };
  onEdit: (time: TTime) => void;
  onRemove: (time: TTime, index: number) => void;
  times: TTime[];
}) => (
  <>
    {times.map((time, index) => {
      const day = formatDateName(
        time.date,
        dateNameMap[dayjs(time.date).format("YYYY-MM-DD")]
      );
      const slots = time.positionList.reduce(
        (sum, p) => sum + Number(p.slots),
        0
      );
      return (
        <Accordion
          disableGutters
          key={time.id}
          slotProps={{ transition: { unmountOnExit: true } }}
          variant="outlined"
        >
          <AccordionSummary expandIcon={<ExpandMoreIcon />}>
            <Box sx={{ minWidth: 0 }}>
              <Typography component="span" sx={{ fontWeight: 600 }}>
                {day}, {formatTime(time.startTime, time.endTime)}
              </Typography>
              {time.canceled && (
                <Chip label="Canceled" size="small" sx={{ ml: 1 }} />
              )}
              <Typography color="text.secondary" variant="body2">
                {[
                  time.instance,
                  time.meal !== "None" && time.meal,
                  `${time.positionList.length} positions`,
                  `${slots} slots`,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </Typography>
            </Box>
          </AccordionSummary>
          <AccordionDetails>
            {time.notes && (
              <Typography sx={{ mb: 1, overflowWrap: "anywhere" }}>
                {time.notes}
              </Typography>
            )}
            <Table size="small" sx={{ mb: 2 }}>
              <TableHead>
                <TableRow>
                  <TableCell>Position</TableCell>
                  <TableCell align="right">Slots</TableCell>
                  <TableCell align="right">CSP</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {time.positionList.map((p) => (
                  <TableRow key={`${p.timePositionId}-${p.positionId}`}>
                    <TableCell>
                      {p.alias}
                      {p.alias !== p.name && (
                        <Typography color="text.secondary" variant="body2">
                          {p.name}
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell align="right">{p.slots}</TableCell>
                    <TableCell align="right">{p.sapPoints}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Stack direction="row" spacing={1}>
              <Button
                onClick={() => onEdit(time)}
                startIcon={<EditIcon />}
                variant="contained"
              >
                Edit time
              </Button>
              <Button
                onClick={() => onRemove(time, index)}
                startIcon={<CloseIcon />}
                variant="outlined"
              >
                Remove time
              </Button>
            </Stack>
          </AccordionDetails>
        </Accordion>
      );
    })}
  </>
);
