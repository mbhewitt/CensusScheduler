import { Close as CloseIcon, Save as SaveIcon } from "@mui/icons-material";
import {
  Button,
  Checkbox,
  DialogActions,
  FormControlLabel,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import Link from "next/link";
import { useSnackbar } from "notistack";
import { useEffect, useState } from "react";

import { DialogContainer } from "@/components/general/DialogContainer";
import { SnackbarText } from "@/components/general/SnackbarText";
import type { IResShiftVolunteerInformation } from "@/components/types/shifts";
import { DRAFT_SAVED, fetcherTrigger } from "@/utils/fetcher";

interface IShiftVolunteersDialogEditProps {
  data: IResShiftVolunteerInformation;
  handleDialogClose: () => void;
  handleSaved: () => void;
  isDialogOpen: boolean;
  timeId: number;
}

// "HH:mm" from a stored "YYYY-MM-DD HH:mm" (or bare "HH:mm")
const hhmm = (t: string) => t.match(/\d{2}:\d{2}/)?.[0] ?? "";
// the shift's day; a time with no op_dates link still has it in start_time
const dayOf = (shift: { date: string | null; startTime: string }) =>
  shift.date || (shift.startTime.match(/^\d{4}-\d{2}-\d{2}/)?.[0] ?? "");

// Item 5 (#731, Mew 2026-11-29): edit this one shift time from its page,
// SuperAdmins only (same as the Shift Types editor). Saves through
// PATCH /api/shifts/types/{typeId}/times/{timeId}, which emails the people on
// it when it's canceled, restored or moved.
export const ShiftVolunteersDialogEdit = ({
  data,
  handleDialogClose,
  handleSaved,
  isDialogOpen,
  timeId,
}: IShiftVolunteersDialogEditProps) => {
  const { enqueueSnackbar } = useSnackbar();
  const { shift, positionList } = data;
  const [date, setDate] = useState(dayOf(shift));
  const [startTime, setStartTime] = useState(hhmm(shift.startTime));
  const [endTime, setEndTime] = useState(hhmm(shift.endTime));
  const [notes, setNotes] = useState(shift.notes ?? "");
  const [canceled, setCanceled] = useState(shift.canceled);
  const [positions, setPositions] = useState(positionList);
  const [isSaving, setIsSaving] = useState(false);
  // start from the saved values every time it opens
  useEffect(() => {
    if (!isDialogOpen) return;
    setDate(dayOf(shift));
    setStartTime(hhmm(shift.startTime));
    setEndTime(hhmm(shift.endTime));
    setNotes(shift.notes ?? "");
    setCanceled(shift.canceled);
    setPositions(positionList);
  }, [isDialogOpen, shift, positionList]);

  const isMoved =
    date !== dayOf(shift) ||
    startTime !== hhmm(shift.startTime) ||
    endTime !== hhmm(shift.endTime);
  const filled = data.volunteerList.length;

  const save = async () => {
    setIsSaving(true);
    try {
      // the PATCH body for a given state; the saved state is the "before"
      const bodyOf = (v: {
        canceled: boolean;
        date: string;
        endTime: string;
        notes: string;
        positions: typeof positionList;
        startTime: string;
      }) => ({
        canceled: v.canceled,
        date: v.date,
        endTime: v.endTime,
        notes: v.notes,
        positionList: v.positions.map(
          ({ csp, positionName, slotsTotal, timePositionId }) => ({
            // for the Drafts card; the API reads the id
            name: positionName,
            sapPoints: Number(csp),
            slots: Number(slotsTotal),
            timePositionId,
          })
        ),
        startTime: v.startTime,
      });
      await fetcherTrigger(
        `/api/shifts/types/${shift.typeId}/times/${timeId}`,
        {
          arg: {
            body: bodyOf({
              canceled,
              date,
              endTime,
              notes,
              positions,
              startTime,
            }),
            draft: {
              before: bodyOf({
                canceled: shift.canceled,
                date: dayOf(shift),
                endTime: hhmm(shift.endTime),
                notes: shift.notes ?? "",
                positions: positionList,
                startTime: hhmm(shift.startTime),
              }),
              label: `Shift ${dayOf(shift)} ${hhmm(shift.startTime)}`,
            },
            method: "PATCH",
          },
        }
      );
      handleSaved();
      handleDialogClose();
      enqueueSnackbar(<SnackbarText>Shift {DRAFT_SAVED}</SnackbarText>, {
        variant: "success",
      });
    } catch (err) {
      enqueueSnackbar(<SnackbarText>{(err as Error).message}</SnackbarText>, {
        persist: true,
        variant: "error",
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <DialogContainer
      handleDialogClose={handleDialogClose}
      isDialogOpen={isDialogOpen}
      text="Edit this shift"
    >
      <Stack gap={2} sx={{ mt: 1 }}>
        <Stack direction={{ xs: "column", sm: "row" }} gap={2}>
          <TextField
            label="Day"
            onChange={(e) => setDate(e.target.value)}
            slotProps={{ inputLabel: { shrink: true } }}
            type="date"
            value={date}
          />
          <TextField
            label="Start"
            onChange={(e) => setStartTime(e.target.value)}
            slotProps={{ inputLabel: { shrink: true } }}
            type="time"
            value={startTime}
          />
          <TextField
            label="End"
            onChange={(e) => setEndTime(e.target.value)}
            slotProps={{ inputLabel: { shrink: true } }}
            type="time"
            value={endTime}
          />
        </Stack>
        {isMoved && filled > 0 && !canceled && (
          <Typography color="warning.main" variant="body2">
            Once published, moving it emails the {filled} people on it the new
            time with an updated calendar invite. They can drop it without
            penalty, and not checking in to it won&apos;t count against them.
          </Typography>
        )}
        <TextField
          label="Notes"
          minRows={2}
          multiline
          onChange={(e) => setNotes(e.target.value)}
          value={notes}
        />
        {positions.map((p, i) => {
          const set = (patch: Partial<typeof p>) =>
            setPositions(
              positions.map((q, j) => (j === i ? { ...q, ...patch } : q))
            );
          return (
            <Stack
              alignItems="center"
              direction="row"
              gap={2}
              key={p.timePositionId}
            >
              <Typography sx={{ flexGrow: 1 }}>{p.positionName}</Typography>
              <TextField
                helperText={`${p.slotsFilled} filled`}
                label="Slots"
                onChange={(e) => set({ slotsTotal: Number(e.target.value) })}
                size="small"
                slotProps={{ htmlInput: { max: 1000, min: 1 } }}
                sx={{ width: 100 }}
                type="number"
                value={p.slotsTotal}
              />
              <TextField
                helperText=" "
                label="CSP"
                onChange={(e) => set({ csp: Number(e.target.value) })}
                size="small"
                slotProps={{ htmlInput: { max: 100, min: 0 } }}
                sx={{ width: 100 }}
                type="number"
                value={p.csp}
              />
            </Stack>
          );
        })}
        <FormControlLabel
          control={
            <Checkbox
              checked={canceled}
              onChange={(e) => setCanceled(e.target.checked)}
            />
          }
          label="Canceled (emails the people on it)"
        />
        <Typography variant="body2">
          Name, details, meal and positions are on the{" "}
          <Link href={`/shifts/types/update/${shift.typeId}`}>shift type</Link>.
        </Typography>
      </Stack>
      <DialogActions>
        <Button
          disabled={isSaving}
          onClick={handleDialogClose}
          startIcon={<CloseIcon />}
          variant="outlined"
        >
          Cancel
        </Button>
        <Button
          disabled={isSaving || !date || !startTime || !endTime}
          onClick={save}
          startIcon={<SaveIcon />}
          variant="contained"
        >
          Save
        </Button>
      </DialogActions>
    </DialogContainer>
  );
};
