import {
  Close as CloseIcon,
  UpdateDisabled as UpdateDisabledIcon,
} from "@mui/icons-material";
import {
  Button,
  DialogActions,
  DialogContentText,
  List,
  ListItem,
  ListItemText,
  Typography,
} from "@mui/material";
import Link from "next/link";
import { useSnackbar } from "notistack";
import useSWR from "swr";

import { DialogContainer } from "@/components/general/DialogContainer";
import { ErrorAlert } from "@/components/general/ErrorAlert";
import { Loading } from "@/components/general/Loading";
import { SnackbarText } from "@/components/general/SnackbarText";
import type { IResShiftTypeTimePositionItem } from "@/components/types/shifts/types";
import { useLoadError } from "@/hooks/useLoadError";
import { fetcherGet } from "@/utils/fetcher";

interface ITimeItem {
  id: number;
  index: number;
  name: string;
}
interface IPositionItem {
  id: number;
  name: string;
}
interface IShiftTypesTimeDialogRemoveProps {
  handleDialogClose: () => void;
  handleTimeExistRemove: (index: number, positionId: number) => void;
  isDialogOpen: boolean;
  timeItem: ITimeItem;
  typeId: number;
}

export const ShiftTypesTimeDialogRemove = ({
  handleDialogClose,
  handleTimeExistRemove,
  isDialogOpen,
  timeItem,
  typeId,
}: IShiftTypesTimeDialogRemoveProps) => {
  // fetching, mutation, and revalidation
  // ------------------------------------------------------------
  const {
    data,
    error,
  }: {
    data: IResShiftTypeTimePositionItem[];
    error: Error | undefined;
  } = useSWR(
    timeItem.id
      ? `/api/shifts/types/${typeId}/times/${timeItem.id}/positions`
      : null,
    fetcherGet
  );

  // other hooks
  // ------------------------------------------------------------
  const { enqueueSnackbar } = useSnackbar();

  // logic
  // ------------------------------------------------------------
  const nothingToShow = useLoadError([error, data]);
  if (nothingToShow)
    return (
      <DialogContainer
        handleDialogClose={handleDialogClose}
        isDialogOpen={isDialogOpen}
        text="Remove time"
      >
        <ErrorAlert />
      </DialogContainer>
    );
  if (!data)
    return (
      <DialogContainer
        handleDialogClose={handleDialogClose}
        isDialogOpen={isDialogOpen}
        text="Remove role"
      >
        <Loading />
      </DialogContainer>
    );

  const handleTimeRemove = async () => {
    handleTimeExistRemove(timeItem.index, timeItem.id);

    enqueueSnackbar(
      <SnackbarText>
        <strong>{timeItem.name}</strong> time has been removed
      </SnackbarText>,
      {
        variant: "success",
      }
    );
    handleDialogClose();
  };

  // render
  // ------------------------------------------------------------
  return (
    <DialogContainer
      handleDialogClose={handleDialogClose}
      isDialogOpen={isDialogOpen}
      text="Remove time"
    >
      {data && data.length > 0 ? (
        <>
          <DialogContentText>
            <Typography component="span">
              To remove{" "}
              <Link href={`/shifts/${timeItem.id}/volunteers`}>
                <strong>{timeItem.name}</strong>
              </Link>
              , volunteers must be removed from this time in the following
              positions:
            </Typography>
          </DialogContentText>
          <List sx={{ display: "inline-block", pl: 2, listStyleType: "disc" }}>
            {data.map((positionItem: IPositionItem) => {
              return (
                <ListItem
                  disablePadding
                  key={positionItem.id}
                  sx={{ display: "list-item", pl: 0 }}
                >
                  <ListItemText>{positionItem.name}</ListItemText>
                </ListItem>
              );
            })}
          </List>
        </>
      ) : (
        <DialogContentText>
          <Typography component="span">
            Are you sure you want to remove <strong>{timeItem.name}</strong>{" "}
            time?
          </Typography>
        </DialogContentText>
      )}
      <DialogActions>
        <Button
          startIcon={<CloseIcon />}
          onClick={handleDialogClose}
          type="button"
          variant="outlined"
        >
          Cancel
        </Button>
        <Button
          disabled={data && data.length > 0}
          onClick={handleTimeRemove}
          startIcon={<UpdateDisabledIcon />}
          type="submit"
          variant="contained"
        >
          Remove time
        </Button>
      </DialogActions>
    </DialogContainer>
  );
};
