import {
  Chat as ChatIcon,
  EventAvailable as EventAvailableIcon,
  EventBusy as EventBusyIcon,
  Groups3 as Groups3Icon,
  MoreHoriz as MoreHorizIcon,
} from "@mui/icons-material";
import {
  Box,
  Button,
  Chip,
  IconButton,
  lighten,
  ListItemIcon,
  ListItemText,
  MenuItem,
  MenuList,
  Stack,
  Switch,
  Typography,
  useMediaQuery,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import dayjs from "dayjs";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSnackbar } from "notistack";
import { useContext, useEffect, useState } from "react";
import useSWR, { KeyedMutator } from "swr";
import useSWRMutation from "swr/mutation";

import { VolunteerShiftsDialogRemove } from "@/app/volunteers/[shiftboardId]/account/VolunteerShiftsDialogRemove";
import { VolunteerShiftsDialogReview } from "@/app/volunteers/[shiftboardId]/account/VolunteerShiftsDialogReview";
import { DataTable } from "@/components/general/DataTable";
import { ErrorAlert } from "@/components/general/ErrorAlert";
import { Loading } from "@/components/general/Loading";
import { MoreMenu } from "@/components/general/MoreMenu";
import { SnackbarText } from "@/components/general/SnackbarText";
import type { IReqSwitchValues, ISwitchValues } from "@/components/types";
import type { IResVolunteerShiftItem } from "@/components/types/volunteers";
import {
  REMOVE_SHIFT_VOLUNTEER_RES,
  SHIFT_DURING,
  SHIFT_FUTURE,
  SHIFT_PAST,
  TOGGLE_CHECK_IN_REQ,
  TOGGLE_CHECK_IN_RES,
  UPDATE_REVIEW_RES,
  UPDATE_TYPE_CHECK_IN,
} from "@/constants";
import { useIsOnPlaya } from "@/hooks/useIsOnPlaya";
import { DeveloperModeContext } from "@/state/developer-mode/context";
import { SessionContext } from "@/state/session/context";
import { checkIsAdmin } from "@/utils/checkIsRoleExist";
import { confirmUncheckIn } from "@/utils/confirmUncheckIn";
import { fetcherGet, fetcherTrigger } from "@/utils/fetcher";
import { formatDateName, formatTime } from "@/utils/formatDateTime";
import { getCheckInType } from "@/utils/getCheckInType";
import { getColorMap } from "@/utils/getColorMap";
import { liveSocket } from "@/utils/liveSocket";
import {
  setCellHeaderPropsCenter,
  setCellPropsCenter,
} from "@/utils/setCellPropsCenter";

enum DialogList {
  Remove,
  Review,
}
interface IVolunteerShiftsProps {
  shiftboardId: number;
}
interface IState {
  dialogItem: number;
  shift: {
    critical: boolean;
    date: string;
    dateName: string;
    endTime: string;
    positionName: string;
    startTime: string;
    timeId: number;
    timePositionId: number;
  };
  volunteer: {
    isCheckedIn: boolean;
    notes: string;
    rating: null | number;
  };
}

const socket = liveSocket();
export const VolunteerShifts = ({ shiftboardId }: IVolunteerShiftsProps) => {
  // context
  // ------------------------------------------------------------
  const {
    developerModeState: {
      accountType,
      dateTime: { value: dateTimeValue },
    },
  } = useContext(DeveloperModeContext);
  const {
    sessionState: {
      user: {
        roleList,
        playaName,
        shiftboardId: shiftboardIdViewer,
        worldName,
      },
    },
  } = useContext(SessionContext);
  // Check-in is a walk-up (on-playa) feature; a provisioned tablet counts as
  // on-playa so the lab tablet shows the check-in column + toggle. Hook must be
  // above the early return below.
  const isOnPlaya = useIsOnPlaya() === true;

  // state
  // ------------------------------------------------------------
  const [dialogCurrent, setDialogCurrent] = useState<IState>({
    dialogItem: 0,
    shift: {
      critical: false,
      date: "",
      dateName: "",
      endTime: "",
      positionName: "",
      startTime: "",
      timeId: 0,
      timePositionId: 0,
    },
    volunteer: {
      isCheckedIn: false,
      notes: "",
      rating: null,
    },
  });

  const [isDialogOpen, setIsDialogOpen] = useState(false);

  // fetching, mutation, and revalidation
  // ------------------------------------------------------------
  const router = useRouter();
  const {
    data,
    error,
    mutate,
  }: {
    data: IResVolunteerShiftItem[];
    error: Error | undefined;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    mutate: KeyedMutator<any>;
  } = useSWR(`/api/volunteers/${shiftboardId}/shifts`, fetcherGet);
  const { trigger } = useSWRMutation(
    `/api/volunteers/${shiftboardId}/shifts`,
    fetcherTrigger
  );

  // other hooks
  // ------------------------------------------------------------
  const { enqueueSnackbar } = useSnackbar();
  const theme = useTheme();
  // match the same 600px breakpoint the shared DataTable switches at
  const isMobile = useMediaQuery("(max-width:600px)");

  // side effects
  // ------------------------------------------------------------
  useEffect(() => {
    // listen for socket events
    (async () => {
      try {
        await fetch("/api/socket");

        socket.on(
          TOGGLE_CHECK_IN_RES,
          ({
            checked,
            timePositionId,
          }: {
            checked: boolean;
            timePositionId: number;
          }) => {
            if (data) {
              const dataMutate = structuredClone(data);
              const volunteerShiftItemFound = dataMutate.find(
                (volunteerShiftItem: IResVolunteerShiftItem) =>
                  volunteerShiftItem.shift.timePositionId === timePositionId
              );
              if (volunteerShiftItemFound) {
                volunteerShiftItemFound.volunteer.isCheckedIn = checked;
              }

              mutate(dataMutate);
            }
          }
        );
        // #940: carries no review; refetch what this viewer may see
        socket.on(UPDATE_REVIEW_RES, () => {
          mutate();
        });
        socket.on(REMOVE_SHIFT_VOLUNTEER_RES, ({ timePositionId }) => {
          if (data) {
            const dataMutate = structuredClone(data);
            const volunteerShiftListNew = dataMutate.filter(
              (volunteerShiftItem: IResVolunteerShiftItem) =>
                volunteerShiftItem.shift.timePositionId !== timePositionId
            );

            mutate(volunteerShiftListNew);
          }
        });
      } catch (error) {
        if (error instanceof Error) {
          enqueueSnackbar(
            <SnackbarText>
              <strong>{error.message}</strong>
            </SnackbarText>,
            {
              persist: true,
              variant: "error",
            }
          );
        }

        throw error;
      }
    })();
  }, [data, enqueueSnackbar, mutate]);

  // logic
  // ------------------------------------------------------------
  if (error)
    return (
      <>
        <Typography component="h2" sx={{ mb: 1 }} variant="h4">
          My Shifts
        </Typography>
        <ErrorAlert />
      </>
    );
  if (!data)
    return (
      <>
        <Typography component="h2" sx={{ mb: 1 }} variant="h4">
          My Shifts
        </Typography>
        <Loading />
      </>
    );

  const isAdmin = checkIsAdmin(accountType, roleList);
  // #940: nobody reviews (or sees reviews of) themselves
  const canReview = isAdmin && shiftboardIdViewer !== shiftboardId;
  const handleCheckInToggle = async ({
    shift: { positionName, timePositionId },
    volunteer: { isCheckedIn, playaName, shiftboardId, worldName },
  }: ISwitchValues) => {
    if (!confirmUncheckIn(isCheckedIn, playaName, worldName, positionName)) {
      return;
    }
    try {
      const body: IReqSwitchValues = {
        isCheckedIn,
        shiftboardId,
        timePositionId,
        updateType: UPDATE_TYPE_CHECK_IN,
      };

      // update database
      await trigger({
        body,
        method: "PATCH",
      });
      socket.emit(TOGGLE_CHECK_IN_REQ, {
        isCheckedIn,
        shiftboardId,
        timePositionId,
      });

      enqueueSnackbar(
        <SnackbarText>
          <strong>
            {playaName} &quot;{worldName}&quot;
          </strong>{" "}
          for <strong>{positionName}</strong> has{" "}
          <strong>checked {isCheckedIn ? "in" : "out"}</strong>
        </SnackbarText>,
        {
          variant: "success",
        }
      );
    } catch (error) {
      if (error instanceof Error) {
        enqueueSnackbar(
          <SnackbarText>
            <strong>{error.message}</strong>
          </SnackbarText>,
          {
            persist: true,
            variant: "error",
          }
        );
      }

      throw error;
    }
  };

  // prepare datatable
  const columnList = [
    {
      name: "Date",
      options: { sortThirdClickReset: true },
    },
    {
      name: "Time",
      options: { filter: false, sortThirdClickReset: true },
    },

    {
      name: "Position - hidden", // hide for filter dialog
      label: "Position",
      options: {
        display: false,
      },
    },
    { name: "Position", options: { filter: false, sortThirdClickReset: true } },
    {
      name: "Check in",
      options: {
        display: (isOnPlaya ? "true" : "excluded") as "true" | "excluded",
        filter: false,
        searchable: false,
        setCellHeaderProps: setCellHeaderPropsCenter,
        setCellProps: setCellPropsCenter,
        sort: false,
      },
    },
    {
      name: "Actions",
      options: {
        filter: false,
        searchable: false,
        setCellHeaderProps: setCellHeaderPropsCenter,
        setCellProps: setCellPropsCenter,
        sort: false,
      },
    },
  ];
  if (isAdmin) {
    columnList.splice(5, 0, {
      name: "Admin review",
      options: {
        filter: false,
        searchable: false,
        setCellHeaderProps: setCellHeaderPropsCenter,
        setCellProps: setCellPropsCenter,
        sort: false,
      },
    });
  }

  const colorMapDisplay = getColorMap(data);
  const dataTable = data.map(
    ({
      department: { name: departmentName },
      shift: {
        canceled,
        critical,
        date,
        dateName,
        endTime,
        positionName,
        startTime,
        timeId,
        timePositionId,
      },
      volunteer: { isCheckedIn, notes, rating },
    }: IResVolunteerShiftItem) => {
      // evaluate the check-in type and available features
      const checkInType = getCheckInType({
        dateTime: dayjs(dateTimeValue),
        endTime: dayjs(endTime),
        startTime: dayjs(startTime),
      });
      let isVolunteerRemoveAvailable = false;
      let isCheckInAvailable = false;

      switch (checkInType) {
        case SHIFT_FUTURE:
          isVolunteerRemoveAvailable = true;
          isCheckInAvailable = false;
          break;
        case SHIFT_DURING: {
          isVolunteerRemoveAvailable = true;
          isCheckInAvailable = true;
          break;
        }
        case SHIFT_PAST: {
          isVolunteerRemoveAvailable = isAdmin;
          isCheckInAvailable = isAdmin;
          break;
        }
        default: {
          throw new Error(`Unknown check-in type: ${checkInType}`);
        }
      }
      const actionsMenu = (
        <MoreMenu
          label={`More actions for ${positionName}`}
          Icon={<MoreHorizIcon />}
          key={`${shiftboardId}-menu`}
          MenuList={
            <MenuList>
              <MenuItem component={Link} href={`/shifts/${timeId}/volunteers`}>
                <ListItemIcon>
                  <Groups3Icon />
                </ListItemIcon>
                <ListItemText>View volunteers</ListItemText>
              </MenuItem>
              <MenuItem
                disabled={!isVolunteerRemoveAvailable}
                onClick={() => {
                  setDialogCurrent({
                    dialogItem: DialogList.Remove,
                    shift: {
                      critical,
                      date,
                      dateName,
                      endTime,
                      positionName,
                      startTime,
                      timeId,
                      timePositionId,
                    },
                    volunteer: {
                      isCheckedIn: false,
                      notes: "",
                      rating: null,
                    },
                  });
                  setIsDialogOpen(true);
                }}
              >
                <ListItemIcon>
                  <EventBusyIcon />
                </ListItemIcon>
                <ListItemText>Remove shift</ListItemText>
              </MenuItem>
            </MenuList>
          }
        />
      );

      const positionCell = canceled ? (
        <Box
          key={`${timePositionId}-position`}
          sx={{ alignItems: "center", display: "flex", gap: 1 }}
        >
          <Chip
            label={positionName}
            sx={{
              backgroundColor: colorMapDisplay[departmentName],
              textDecoration: "line-through",
            }}
          />
          <Typography
            component="span"
            sx={{ color: "error.main", fontWeight: 700 }}
          >
            CANCELED
          </Typography>
        </Box>
      ) : (
        <Chip
          key={`${timePositionId}-chip`}
          label={positionName}
          sx={{ backgroundColor: colorMapDisplay[departmentName] }}
        />
      );

      return [
        formatDateName(date, dateName),
        formatTime(startTime, endTime),
        positionName,
        positionCell,
        <Switch
          slotProps={{
            input: {
              "aria-label": `Checked in for ${positionName}`,
              role: "switch",
            },
          }}
          checked={isCheckedIn}
          disabled={!isCheckInAvailable}
          onChange={(event) =>
            handleCheckInToggle({
              shift: {
                positionName,
                timePositionId,
              },
              volunteer: {
                isCheckedIn: event.target.checked,
                playaName,
                shiftboardId: Number(shiftboardId),
                worldName,
              },
            })
          }
          key={`${shiftboardId}-volunteer-shift`}
        />,

        // if volunteer is admin
        // then display volunteer shift review and volunteer menu
        canReview ? (
          <IconButton
            aria-label="Review"
            onClick={() => {
              setDialogCurrent({
                dialogItem: DialogList.Review,
                shift: {
                  critical,
                  date,
                  dateName,
                  endTime,
                  positionName,
                  startTime,
                  timeId: 0,
                  timePositionId,
                },
                volunteer: {
                  isCheckedIn: false,
                  notes,
                  rating,
                },
              });
              setIsDialogOpen(true);
            }}
          >
            {rating ? (
              <ChatIcon color="primary" />
            ) : (
              <ChatIcon color="disabled" />
            )}
          </IconButton>
        ) : (
          actionsMenu
        ),
        isAdmin && actionsMenu,
      ];
    }
  );
  const shiftDateCurrent = "";
  let shiftDateToggle = false;
  const optionListCustom = {
    setRowProps: (row: string[]) => {
      if (row[0] !== shiftDateCurrent) {
        shiftDateToggle = !shiftDateToggle;
      }

      return {
        sx: {
          backgroundColor: shiftDateToggle
            ? lighten(theme.palette.secondary.main, 0.9)
            : theme.palette.common.white,
        },
      };
    },
    sortOrder: {
      direction: "asc" as const,
      name: "Date",
    },
  };

  // render
  // ------------------------------------------------------------
  return (
    <>
      <Stack
        alignItems="flex-end"
        direction="row"
        justifyContent="space-between"
        sx={{ mb: 2 }}
      >
        <Typography component="h2" variant="h4">
          My Shifts
        </Typography>
        <Button
          onClick={() => {
            router.push("/shifts");
          }}
          startIcon={<EventAvailableIcon />}
          type="button"
          variant="contained"
        >
          Add shift
        </Button>
      </Stack>
      {isMobile ? (
        <Stack spacing={1}>
          {data.map(
            ({
              department: { name: departmentName },
              shift: {
                canceled,
                critical,
                date,
                dateName,
                endTime,
                positionName,
                startTime,
                timeId,
                timePositionId,
              },
              volunteer: { isCheckedIn, notes, rating },
            }: IResVolunteerShiftItem) => {
              // evaluate the check-in type and available features
              const checkInType = getCheckInType({
                dateTime: dayjs(dateTimeValue),
                endTime: dayjs(endTime),
                startTime: dayjs(startTime),
              });
              let isVolunteerRemoveAvailable = false;
              let isCheckInAvailable = false;

              switch (checkInType) {
                case SHIFT_FUTURE:
                  isVolunteerRemoveAvailable = true;
                  isCheckInAvailable = false;
                  break;
                case SHIFT_DURING: {
                  isVolunteerRemoveAvailable = true;
                  isCheckInAvailable = true;
                  break;
                }
                case SHIFT_PAST: {
                  isVolunteerRemoveAvailable = isAdmin;
                  isCheckInAvailable = isAdmin;
                  break;
                }
                default: {
                  throw new Error(`Unknown check-in type: ${checkInType}`);
                }
              }

              return (
                <Box
                  key={`${timePositionId}-volunteer-shift-card`}
                  sx={{
                    bgcolor: "background.paper",
                    border: 1,
                    borderColor: "divider",
                    borderRadius: 1,
                    px: 2,
                    py: 1,
                  }}
                >
                  {/* line 1: position (bold) + canceled marker */}
                  <Typography sx={{ fontWeight: 700 }}>
                    <Box
                      component="span"
                      sx={
                        canceled
                          ? { textDecoration: "line-through" }
                          : undefined
                      }
                    >
                      {positionName}
                    </Box>
                    {canceled && (
                      <Typography
                        component="span"
                        sx={{ color: "error.main", fontWeight: 700, ml: 1 }}
                      >
                        CANCELED
                      </Typography>
                    )}
                  </Typography>
                  {/* line 2: date · time (secondary) + inline controls */}
                  <Stack
                    alignItems="center"
                    direction="row"
                    justifyContent="space-between"
                  >
                    <Typography
                      variant="body2"
                      sx={{ color: "text.secondary" }}
                    >
                      {formatDateName(date, dateName)} ·{" "}
                      {formatTime(startTime, endTime)}
                    </Typography>
                    <Stack alignItems="center" direction="row">
                      {isOnPlaya && (
                        <Switch
                          slotProps={{
                            input: {
                              "aria-label": `Checked in for ${positionName}`,
                              role: "switch",
                            },
                          }}
                          checked={isCheckedIn}
                          disabled={!isCheckInAvailable}
                          onChange={(event) =>
                            handleCheckInToggle({
                              shift: {
                                positionName,
                                timePositionId,
                              },
                              volunteer: {
                                isCheckedIn: event.target.checked,
                                playaName,
                                shiftboardId: Number(shiftboardId),
                                worldName,
                              },
                            })
                          }
                        />
                      )}
                      {canReview && (
                        <IconButton
                          aria-label="Review"
                          onClick={() => {
                            setDialogCurrent({
                              dialogItem: DialogList.Review,
                              shift: {
                                critical,
                                date,
                                dateName,
                                endTime,
                                positionName,
                                startTime,
                                timeId: 0,
                                timePositionId,
                              },
                              volunteer: {
                                isCheckedIn: false,
                                notes,
                                rating,
                              },
                            });
                            setIsDialogOpen(true);
                          }}
                        >
                          {rating ? (
                            <ChatIcon color="primary" />
                          ) : (
                            <ChatIcon color="disabled" />
                          )}
                        </IconButton>
                      )}
                      <MoreMenu
                        label={`More actions for ${positionName}`}
                        Icon={<MoreHorizIcon />}
                        MenuList={
                          <MenuList>
                            <MenuItem
                              component={Link}
                              href={`/shifts/${timeId}/volunteers`}
                            >
                              <ListItemIcon>
                                <Groups3Icon />
                              </ListItemIcon>
                              <ListItemText>View volunteers</ListItemText>
                            </MenuItem>
                            <MenuItem
                              disabled={!isVolunteerRemoveAvailable}
                              onClick={() => {
                                setDialogCurrent({
                                  dialogItem: DialogList.Remove,
                                  shift: {
                                    critical,
                                    date,
                                    dateName,
                                    endTime,
                                    positionName,
                                    startTime,
                                    timeId,
                                    timePositionId,
                                  },
                                  volunteer: {
                                    isCheckedIn: false,
                                    notes: "",
                                    rating: null,
                                  },
                                });
                                setIsDialogOpen(true);
                              }}
                            >
                              <ListItemIcon>
                                <EventBusyIcon />
                              </ListItemIcon>
                              <ListItemText>Remove shift</ListItemText>
                            </MenuItem>
                          </MenuList>
                        }
                      />
                    </Stack>
                  </Stack>
                </Box>
              );
            }
          )}
        </Stack>
      ) : (
        <DataTable
          columnList={columnList}
          dataTable={dataTable}
          optionListCustom={optionListCustom}
        />
      )}

      {/* remove dialog */}
      <VolunteerShiftsDialogRemove
        handleDialogClose={() => setIsDialogOpen(false)}
        isDialogOpen={
          dialogCurrent.dialogItem === DialogList.Remove && isDialogOpen
        }
        shift={dialogCurrent.shift}
        volunteer={{ shiftboardId }}
      />

      {/* review dialog */}
      <VolunteerShiftsDialogReview
        handleDialogClose={() => setIsDialogOpen(false)}
        isDialogOpen={
          dialogCurrent.dialogItem === DialogList.Review && isDialogOpen
        }
        shift={dialogCurrent.shift}
        volunteer={{
          notes: dialogCurrent.volunteer.notes,
          rating: dialogCurrent.volunteer.rating,
          shiftboardId,
        }}
      />
    </>
  );
};
