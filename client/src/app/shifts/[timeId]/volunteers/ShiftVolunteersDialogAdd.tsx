import {
  Close as CloseIcon,
  PersonAddAlt1 as PersonAddAlt1Icon,
} from "@mui/icons-material";
import {
  Alert,
  Autocomplete,
  Button,
  Checkbox,
  CircularProgress,
  DialogActions,
  FormControl,
  FormControlLabel,
  FormHelperText,
  Grid,
  InputLabel,
  MenuItem,
  Select,
  TextField,
  Typography,
} from "@mui/material";
import dayjs from "dayjs";
import isBetween from "dayjs/plugin/isBetween";
import { useSnackbar } from "notistack";
import { useContext, useEffect, useState } from "react";
import { Controller, SubmitHandler, useForm } from "react-hook-form";
import useSWR from "swr";
import useSWRMutation from "swr/mutation";

import { DialogContainer } from "@/components/general/DialogContainer";
import { ErrorAlert } from "@/components/general/ErrorAlert";
import { FormattedText } from "@/components/general/FormattedText";
import { Loading } from "@/components/general/Loading";
import { SnackbarText } from "@/components/general/SnackbarText";
import type { IVolunteerOption, TCheckInTypes } from "@/components/types";
import type {
  IReqShiftVolunteerItem,
  IResShiftAddPreflight,
  IResShiftPositionCountItem,
  IResShiftRowItem,
  IResShiftVolunteerInformation,
  IResShiftVolunteerRowItem,
} from "@/components/types/shifts";
import type {
  IResVolunteerDefaultItem,
  IResVolunteerShiftItem,
} from "@/components/types/volunteers";
import { SHIFT_DURING, SHIFT_FUTURE, SHIFT_PAST } from "@/constants";
import { DeveloperModeContext } from "@/state/developer-mode/context";
import { SessionContext } from "@/state/session/context";
import { checkIsAdmin, checkIsAuthenticated } from "@/utils/checkIsRoleExist";
import { ensure } from "@/utils/ensure";
import { fetcherGet, fetcherTrigger } from "@/utils/fetcher";
import { formatDateName, formatTime } from "@/utils/formatDateTime";

interface IFormValues {
  timeIdTraining: number | "";
  timePositionIdShift: number | "";
  timePositionIdTraining: number | "";
  volunteer: null | IVolunteerOption;
}
interface IShiftVolunteersDialogAddProps {
  checkInType: TCheckInTypes;
  handleDialogClose: () => void;
  isDialogOpen: boolean;
  shiftVolunteersItem: {
    can: { add: boolean };
    positionList: IResShiftPositionCountItem[];
    shift: {
      date: string;
      dateName: string;
      details: string;
      endTime: string;
      startTime: string;
      typeName: string;
    };
    timeId: number;
    volunteerList: IResShiftVolunteerRowItem[];
  };
  // #605: switch this signup to another position of the same shift
  switchFrom?: IResShiftVolunteerRowItem;
}

const defaultValues: IFormValues = {
  timeIdTraining: "",
  timePositionIdShift: "",
  timePositionIdTraining: "",
  volunteer: null,
};
export const ShiftVolunteersDialogAdd = ({
  checkInType,
  handleDialogClose,
  isDialogOpen,
  shiftVolunteersItem: {
    can: { add: addsOthers },
    positionList,
    shift: { date, dateName, details, endTime, startTime, typeName },
    timeId: timeIdShift,
    volunteerList,
  },
  switchFrom,
}: IShiftVolunteersDialogAddProps) => {
  // #308: leaving a critical position has to be acknowledged
  const [isAcknowledged, setIsAcknowledged] = useState(false);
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
      settings: { isAuthenticated: isAuthenticatedSession },
      user: { playaName, roleList, shiftboardId, worldName },
    },
  } = useContext(SessionContext);

  // fetching, mutation, and revalidation
  // ------------------------------------------------------------
  const {
    control,
    formState: { errors },
    handleSubmit,
    reset,
    watch,
  } = useForm({
    defaultValues,
    mode: "onBlur",
  });

  const volunteerWatch = watch("volunteer");
  const timeIdTrainingWatch = watch("timeIdTraining");
  const timePositionIdShiftWatch = watch("timePositionIdShift");
  const {
    data: dataVolunteerList,
    error: errorVolunteerList,
  }: {
    data: IResVolunteerDefaultItem[];
    error: Error | undefined;
  } = useSWR("/api/volunteers/dropdown", fetcherGet);
  const {
    data: dataTrainingList,
    error: errorShiftList,
  }: {
    data: IResShiftRowItem[];
    error: Error | undefined;
  } = useSWR("/api/shifts?filter=trainings", fetcherGet);
  const {
    data: dataVolunteerShiftList,
    error: errorVolunteerShiftList,
  }: {
    data: IResVolunteerShiftItem[];
    error: Error | undefined;
  } = useSWR(
    volunteerWatch
      ? `/api/volunteers/${volunteerWatch?.shiftboardId}/shifts`
      : null,
    fetcherGet
  );
  const {
    data: dataTrainingVolunteerDetails,
    error: errorTrainingVolunteerDetails,
  }: {
    data: IResShiftVolunteerInformation;
    error: Error | undefined;
  } = useSWR(
    timeIdTrainingWatch
      ? `/api/shifts/${timeIdTrainingWatch}/volunteers`
      : null,
    fetcherGet
  );
  const { isMutating, trigger } = useSWRMutation(
    `/api/shifts/${timeIdShift}/volunteers`,
    fetcherTrigger
  );

  // other hooks
  // ------------------------------------------------------------
  const { enqueueSnackbar } = useSnackbar();

  // side effects
  // ------------------------------------------------------------
  const isAuthenticated = checkIsAuthenticated(
    accountType,
    isAuthenticatedSession
  );
  const volunteerSelected =
    volunteerWatch &&
    dataVolunteerList &&
    dataVolunteerList.find(
      (dataVolunteerItem) =>
        dataVolunteerItem.shiftboardId === volunteerWatch.shiftboardId
    );
  useEffect(() => {
    if (isDialogOpen) setIsAcknowledged(false);
    if (switchFrom && isDialogOpen) {
      reset({
        timeIdTraining: "",
        timePositionIdShift: "",
        timePositionIdTraining: "",
        volunteer: {
          label: `${switchFrom.playaName} "${switchFrom.worldName}"`,
          shiftboardId: switchFrom.shiftboardId,
        },
      });
    } else if (isAuthenticated && isDialogOpen) {
      reset({
        timeIdTraining: "",
        timePositionIdShift: "",
        timePositionIdTraining: "",
        volunteer: { label: `${playaName} "${worldName}"`, shiftboardId },
      });
    } else if (isDialogOpen) {
      reset({
        timeIdTraining: "",
        timePositionIdShift: "",
        timePositionIdTraining: "",
        volunteer: null,
      });
    }
  }, [
    isAuthenticated,
    isDialogOpen,
    playaName,
    reset,
    shiftboardId,
    switchFrom,
    worldName,
  ]);

  // Signup rules live on the server (C-863 A2): ask preflight what POST would
  // say for this volunteer + position, and show it. Orange on selection;
  // the POST itself enforces the blockers (red on submit).
  useEffect(() => {
    const volunteerId = volunteerWatch?.shiftboardId;
    if (!volunteerId || !timePositionIdShiftWatch) return;
    let isCurrent = true;
    fetch(`/api/shifts/${timeIdShift}/volunteers/preflight`, {
      method: "POST",
      body: JSON.stringify({
        replaceTimePositionId: switchFrom?.timePositionId,
        shiftboardId: volunteerId,
        timePositionId: timePositionIdShiftWatch,
      }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: IResShiftAddPreflight | null) => {
        if (!isCurrent || !data) return;
        [
          ...data.blockers.map(({ message }) => message),
          ...data.warnings,
        ].forEach((message) =>
          enqueueSnackbar(<SnackbarText>{message}</SnackbarText>, {
            variant: "warning",
          })
        );
      })
      .catch(() => {
        /* advisory only; POST re-checks */
      });
    return () => {
      isCurrent = false;
    };
  }, [
    enqueueSnackbar,
    switchFrom,
    timeIdShift,
    timePositionIdShiftWatch,
    volunteerWatch,
  ]);

  // logic
  // ------------------------------------------------------------
  if (
    errorShiftList ||
    errorTrainingVolunteerDetails ||
    errorVolunteerList ||
    errorVolunteerShiftList
  ) {
    return (
      <DialogContainer
        handleDialogClose={handleDialogClose}
        isDialogOpen={isDialogOpen}
        text="Add volunteer"
      >
        <ErrorAlert />
      </DialogContainer>
    );
  }
  if (!dataVolunteerList || !dataTrainingList) {
    return (
      <DialogContainer
        handleDialogClose={handleDialogClose}
        isDialogOpen={isDialogOpen}
        text="Add volunteer"
      >
        <Loading />
      </DialogContainer>
    );
  }

  const isAdmin = checkIsAdmin(accountType, roleList);
  const prerequisiteIdWatch = positionList.find(
    (shiftPositionItem) =>
      shiftPositionItem.timePositionId === timePositionIdShiftWatch
  )?.prerequisiteId;
  dayjs.extend(isBetween);

  // evaluate check-in type and available shifts and positions
  let volunteerListDisplay: IVolunteerOption[] = [];
  let positionListDisplay: React.JSX.Element[] = [];
  // Order the position dropdown (Mew 2026-08-20): most open slots first, then
  // most total slots, then position (alias) A→Z.
  const positionListByOpen = positionList.filter(
    (item) => item.timePositionId !== switchFrom?.timePositionId
  );
  positionListByOpen.sort((a, b) => {
    const openDiff =
      b.slotsTotal - b.slotsFilled - (a.slotsTotal - a.slotsFilled);
    if (openDiff !== 0) return openDiff;
    if (b.slotsTotal !== a.slotsTotal) return b.slotsTotal - a.slotsTotal;
    return a.positionName.localeCompare(b.positionName);
  });
  const trainingListFiltered = dataTrainingList.filter(
    ({ category: { id: categoryId }, startTime: startTimeTraining }) =>
      // include trainings that match the prerequisite ID
      categoryId === prerequisiteIdWatch &&
      // include trainings with start times that are before the current shift start time
      dayjs(startTimeTraining).isBefore(dayjs(startTime))
  );
  let trainingPositionItemFound: IResVolunteerShiftItem | undefined;
  // find training shift that already exists in volunteer shifts
  const trainingItemFound = trainingListFiltered.find(
    ({ id: timeIdTraining }) => {
      // find training position that already exists in volunteer shifts
      const dataVolunteerShiftItem = dataVolunteerShiftList.find(
        ({ shift: { timeId: timeIdShift } }) => timeIdShift === timeIdTraining
      );

      if (dataVolunteerShiftItem) {
        trainingPositionItemFound = dataVolunteerShiftItem;

        return true;
      }

      return false;
    }
  );
  let trainingListDisplay: React.JSX.Element[] = [];
  let trainingPositionListDisplay: React.JSX.Element[] = [];

  switch (checkInType) {
    case SHIFT_FUTURE: {
      // display volunteer list
      // #940: leads on their shift, VCs and Admins add other people
      if (addsOthers) {
        volunteerListDisplay = dataVolunteerList.map(
          ({ playaName, shiftboardId, worldName }) => ({
            label: `${playaName} "${worldName}"`,
            shiftboardId,
          })
        );
      } else if (isAuthenticated) {
        volunteerListDisplay = [
          {
            label: `${playaName} "${worldName}"`,
            shiftboardId,
          },
        ];
      }

      // display position list
      positionListDisplay = positionListByOpen.map(
        ({
          positionName,
          roleRequiredId,
          slotsFilled,
          slotsTotal,
          timePositionId,
        }) => {
          const isShiftPositionAvailable =
            isAdmin ||
            (slotsTotal - slotsFilled > 0 &&
              (roleRequiredId === 0 ||
                volunteerSelected?.roleList?.some(
                  ({ id: roleId }: { id: number }) => roleId === roleRequiredId
                )));

          return (
            <MenuItem
              disabled={!isShiftPositionAvailable}
              key={`${timePositionId}-position`}
              value={timePositionId}
            >
              {positionName}: {slotsFilled} / {slotsTotal}
            </MenuItem>
          );
        }
      );

      // display training list
      trainingListDisplay = trainingListFiltered.map(
        ({
          date,
          dateName,
          endTime,
          id: timeIdTraining,
          slotsFilled,
          slotsTotal,
          startTime,
          type,
        }: IResShiftRowItem) => {
          const isShiftPositionAvailable =
            isAdmin ||
            (slotsTotal - slotsFilled > 0 &&
              dayjs(dateTimeValue).isBefore(dayjs(startTime)));

          return (
            <MenuItem
              disabled={!isShiftPositionAvailable}
              key={`${timeIdTraining}-training`}
              value={timeIdTraining}
            >
              {`${formatDateName(date, dateName)}, ${formatTime(
                startTime,
                endTime
              )}, ${type}: ${slotsFilled} / ${slotsTotal}`}
            </MenuItem>
          );
        }
      );

      // display training position list
      if (dataTrainingVolunteerDetails) {
        trainingPositionListDisplay =
          dataTrainingVolunteerDetails.positionList.map(
            ({
              positionName,
              roleRequiredId,
              slotsFilled,
              slotsTotal,
              timePositionId,
            }) => {
              const isShiftPositionAvailable =
                isAdmin ||
                (slotsTotal - slotsFilled > 0 &&
                  (roleRequiredId === 0 ||
                    volunteerSelected?.roleList?.some(
                      ({ id: roleId }: { id: number }) =>
                        roleId === roleRequiredId
                    )));

              return (
                <MenuItem
                  disabled={!isShiftPositionAvailable}
                  key={`${timePositionId}-position`}
                  value={timePositionId}
                >
                  {positionName}: {slotsFilled} / {slotsTotal}
                </MenuItem>
              );
            }
          );
      }
      break;
    }
    case SHIFT_DURING:
    case SHIFT_PAST: {
      // display volunteer list
      volunteerListDisplay = dataVolunteerList.map(
        ({ playaName, shiftboardId, worldName }) => ({
          label: `${playaName} "${worldName}"`,
          shiftboardId,
        })
      );

      // display position list
      positionListDisplay = positionListByOpen.map(
        ({ positionName, slotsFilled, slotsTotal, timePositionId }) => (
          <MenuItem key={`${timePositionId}-position`} value={timePositionId}>
            {positionName}: {slotsFilled} / {slotsTotal}
          </MenuItem>
        )
      );

      // display training list
      trainingListDisplay = trainingListFiltered.map(
        ({
          date,
          dateName,
          endTime,
          id: timeIdTraining,
          slotsFilled,
          slotsTotal,
          startTime,
          type,
        }: IResShiftRowItem) => {
          const isShiftPositionAvailable =
            isAdmin ||
            (slotsTotal - slotsFilled > 0 &&
              dayjs(dateTimeValue).isBefore(dayjs(startTime)));

          return (
            <MenuItem
              disabled={!isShiftPositionAvailable}
              key={`${timeIdTraining}-training`}
              value={timeIdTraining}
            >
              {`${formatDateName(date, dateName)}, ${formatTime(
                startTime,
                endTime
              )}, ${type}: ${slotsFilled} / ${slotsTotal}`}
            </MenuItem>
          );
        }
      );

      // display training position list
      if (dataTrainingVolunteerDetails) {
        trainingPositionListDisplay =
          dataTrainingVolunteerDetails.positionList.map(
            ({ positionName, slotsFilled, slotsTotal, timePositionId }) => (
              <MenuItem
                key={`${timePositionId}-position`}
                value={timePositionId}
              >
                {positionName}: {slotsFilled} / {slotsTotal}
              </MenuItem>
            )
          );
      }
      break;
    }
    default: {
      throw new Error(`Unknown check-in type: ${checkInType}`);
    }
  }

  if (switchFrom) {
    volunteerListDisplay = [
      {
        label: `${switchFrom.playaName} "${switchFrom.worldName}"`,
        shiftboardId: switchFrom.shiftboardId,
      },
    ];
  }

  // form submission
  // ------------------------------------------------------------
  const onSubmit: SubmitHandler<IFormValues> = async (formValues) => {
    try {
      const volunteerAdd = ensure(
        dataVolunteerList.find(
          ({ shiftboardId }) =>
            shiftboardId === formValues.volunteer?.shiftboardId
        )
      );
      const shiftPositionAdd = ensure(
        positionList.find(
          ({ timePositionId: timePositionIdShift }) =>
            timePositionIdShift === formValues.timePositionIdShift
        )
      );
      const trainingAdd = dataTrainingList.find(
        ({ id: timeIdTraining }) => timeIdTraining === formValues.timeIdTraining
      );
      const trainingPositionAdd =
        dataTrainingVolunteerDetails?.positionList.find(
          ({ timePositionId: timePositionIdTraining }) =>
            timePositionIdTraining === formValues.timePositionIdTraining
        );
      // add position (or switch to it)
      const body: IReqShiftVolunteerItem = {
        acknowledgeCritical: isAcknowledged,
        id: ensure(timeIdShift),
        replaceTimePositionId: switchFrom?.timePositionId,
        shiftboardId: ensure(formValues.volunteer?.shiftboardId),
        timePositionId: formValues.timePositionIdShift,
      };

      // update database (the server emits the live-refresh event)
      const resAdd: { warnings?: string[] } = await trigger({
        body,
        method: "POST",
      });
      const warningList = [...(resAdd?.warnings ?? [])];

      // add training
      if (trainingAdd) {
        const body: IReqShiftVolunteerItem = {
          id: ensure(timeIdShift),
          shiftboardId: ensure(formValues.volunteer?.shiftboardId),
          timePositionId: formValues.timePositionIdTraining,
        };

        // update database
        const resTraining: { warnings?: string[] } = await trigger({
          body,
          method: "POST",
        });
        warningList.push(...(resTraining?.warnings ?? []));
      }

      enqueueSnackbar(
        <SnackbarText>
          <strong>
            {volunteerAdd.playaName} &quot;{volunteerAdd.worldName}&quot;
          </strong>{" "}
          {switchFrom ? (
            <>
              has moved from <strong>{switchFrom.positionName}</strong> to{" "}
              <strong>{shiftPositionAdd.positionName}</strong>
            </>
          ) : (
            <>
              for <strong>{shiftPositionAdd.positionName}</strong> has been
              added
            </>
          )}
        </SnackbarText>,
        {
          variant: "success",
        }
      );
      warningList.forEach((message) =>
        enqueueSnackbar(<SnackbarText>{message}</SnackbarText>, {
          variant: "warning",
        })
      );
      handleDialogClose();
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

  // render
  // ------------------------------------------------------------
  const title = switchFrom ? "Change position" : "Add volunteer";
  let trainingDisplay: React.ReactNode;

  if (trainingItemFound) {
    trainingDisplay = (
      <Alert severity="info">
        This shift requires training, and you have already signed up for the
        following:
        <br />
        <strong>{trainingItemFound.type}</strong> as{" "}
        <strong>{trainingPositionItemFound?.shift.positionName}</strong> on{" "}
        <strong>
          {formatDateName(
            trainingItemFound.startTime,
            trainingItemFound.dateName
          )}
        </strong>{" "}
        at{" "}
        <strong>
          {formatTime(trainingItemFound.startTime, trainingItemFound.endTime)}
        </strong>
      </Alert>
    );
  } else if (
    timePositionIdShiftWatch !== "" &&
    prerequisiteIdWatch !== 0 &&
    trainingListFiltered.length === 0
  ) {
    trainingDisplay = (
      <Alert severity="warning">
        This shift requires training. However, there are no available trainings
        between now and the shift start time. If you have not enrolled in a
        training <strong>this</strong> year, please speak with a lead before
        signing up for this shift.
      </Alert>
    );
  } else if (trainingListFiltered.length > 0) {
    trainingDisplay = (
      <>
        <Grid size={6}>
          <Controller
            control={control}
            name="timeIdTraining"
            render={({ field }) => (
              <FormControl fullWidth required variant="standard">
                <InputLabel id="timeIdTraining">Training time</InputLabel>
                <Select
                  {...field}
                  error={Boolean(errors.timeIdTraining)}
                  label="Training time *"
                  labelId="timeIdTraining"
                  onChange={(event) => {
                    const timeIdTrainingSelected = event.target.value;
                    const trainingItemFound = ensure(
                      dataTrainingList.find(
                        (dataTrainingItem: IResShiftRowItem) =>
                          dataTrainingItem.id === timeIdTrainingSelected
                      )
                    );
                    const isVolunteerTrainingAvailable =
                      dataVolunteerShiftList.every(
                        (dataVolunteerShiftList) =>
                          !dayjs(trainingItemFound.startTime).isBetween(
                            dayjs(dataVolunteerShiftList.shift.startTime),
                            dayjs(dataVolunteerShiftList.shift.endTime),
                            null,
                            "[]"
                          )
                      );

                    // update field
                    field.onChange(timeIdTrainingSelected);

                    // if volunteer shift causes time conflict
                    // then display warning notification
                    if (!isVolunteerTrainingAvailable) {
                      enqueueSnackbar(
                        <SnackbarText>
                          Adding{" "}
                          <strong>{`${formatDateName(
                            trainingItemFound.startTime,
                            trainingItemFound.dateName
                          )}, ${formatTime(
                            trainingItemFound.startTime,
                            trainingItemFound.endTime
                          )}, ${trainingItemFound.type}`}</strong>{" "}
                          shift will cause a time conflict for{" "}
                          <strong>
                            {volunteerSelected?.playaName} &quot;
                            {volunteerSelected?.worldName}
                            &quot;
                          </strong>
                        </SnackbarText>,
                        {
                          variant: "warning",
                        }
                      );
                    }
                  }}
                >
                  {trainingListDisplay}
                </Select>
                {errors.timeIdTraining && (
                  <FormHelperText error>
                    {errors.timeIdTraining.message}
                  </FormHelperText>
                )}
              </FormControl>
            )}
            rules={{
              required: "Training time is required",
            }}
          />
        </Grid>
        <Grid size={6}>
          <Controller
            control={control}
            name="timePositionIdTraining"
            render={({ field }) => (
              <FormControl fullWidth required variant="standard">
                <InputLabel id="timePositionIdTraining">
                  Training position
                </InputLabel>
                <Select
                  {...field}
                  disabled={!timeIdTrainingWatch}
                  error={Boolean(errors.timePositionIdTraining)}
                  label="Training position *"
                  labelId="timePositionIdTraining"
                  onChange={(event) => {
                    const trainingPositionSelected = event.target.value;
                    const trainingPositionFound =
                      dataTrainingVolunteerDetails.positionList.find(
                        (trainingPositionItem) =>
                          trainingPositionItem.timePositionId ===
                          trainingPositionSelected
                      );

                    // update field
                    field.onChange(trainingPositionSelected);

                    // if there are less than or equal to zero slots available
                    // then display warning notification
                    if (
                      trainingPositionFound &&
                      trainingPositionFound.slotsFilled >=
                        trainingPositionFound.slotsTotal
                    ) {
                      enqueueSnackbar(
                        <SnackbarText>
                          There are{" "}
                          <strong>
                            {trainingPositionFound.slotsTotal -
                              trainingPositionFound.slotsFilled}
                          </strong>{" "}
                          openings available for{" "}
                          <strong>{trainingPositionFound.positionName}</strong>
                        </SnackbarText>,
                        {
                          variant: "warning",
                        }
                      );
                    }
                  }}
                >
                  {trainingPositionListDisplay}
                </Select>
                {errors.timePositionIdTraining && (
                  <FormHelperText error>
                    {errors.timePositionIdTraining.message}
                  </FormHelperText>
                )}
              </FormControl>
            )}
            rules={{
              required: "Training position is required",
            }}
          />
        </Grid>
      </>
    );
  }

  return (
    <DialogContainer
      handleDialogClose={handleDialogClose}
      isDialogOpen={isDialogOpen}
      text={title}
    >
      <form autoComplete="off" onSubmit={handleSubmit(onSubmit)}>
        <Grid container spacing={2}>
          {switchFrom && (
            <Grid size={12}>
              <Typography>
                Current position: <strong>{switchFrom.positionName}</strong>
              </Typography>
              {switchFrom.critical && (
                <Alert severity="warning" sx={{ mt: 1 }}>
                  {switchFrom.positionName} is a critical position — leaving it
                  leaves a gap that must be refilled. The Census volunteer
                  coordinators will be notified.
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={isAcknowledged}
                        onChange={(event) =>
                          setIsAcknowledged(event.target.checked)
                        }
                      />
                    }
                    label="I understand this leaves a critical position unfilled"
                  />
                </Alert>
              )}
            </Grid>
          )}
          <Grid size={6}>
            <Controller
              control={control}
              name="volunteer"
              render={({ field }) => (
                <Autocomplete
                  {...field}
                  disabled={Boolean(switchFrom)}
                  fullWidth
                  isOptionEqualToValue={(option, value: IVolunteerOption) =>
                    option.shiftboardId === value.shiftboardId
                  }
                  onChange={(_event, value) => field.onChange(value)}
                  options={volunteerListDisplay}
                  renderInput={(params) => (
                    <TextField
                      {...params}
                      error={Boolean(errors.volunteer)}
                      helperText={errors.volunteer?.message}
                      label="Volunteer"
                      required
                      variant="standard"
                    />
                  )}
                />
              )}
              rules={{
                required: "Volunteer is required",
                validate: (value) => {
                  if (switchFrom) return true;
                  if (value) {
                    const isVolunteerSlotAvailable = volunteerList.every(
                      (volunteer) =>
                        volunteer.shiftboardId !== value.shiftboardId
                    );

                    return (
                      isVolunteerSlotAvailable ||
                      `${value.label} has been added already`
                    );
                  }

                  return "";
                },
              }}
            />
          </Grid>
          <Grid size={6}>
            <Controller
              control={control}
              name="timePositionIdShift"
              render={({ field }) => (
                <FormControl fullWidth required variant="standard">
                  <InputLabel id="timePositionIdShift">Position</InputLabel>
                  <Select
                    {...field}
                    error={Boolean(errors.timePositionIdShift)}
                    disabled={!volunteerWatch}
                    label="Position *"
                    labelId="timePositionIdShift"
                    onChange={(event) => {
                      const shiftPositionSelected = event.target.value;
                      const shiftPositionFound = positionList.find(
                        (shiftPositionItem) =>
                          shiftPositionItem.timePositionId ===
                          shiftPositionSelected
                      );

                      // update field
                      field.onChange(shiftPositionSelected);

                      // if there are less than or equal to zero slots available
                      // then display warning notification
                      if (
                        shiftPositionFound &&
                        shiftPositionFound.slotsFilled >=
                          shiftPositionFound.slotsTotal
                      ) {
                        enqueueSnackbar(
                          <SnackbarText>
                            There are{" "}
                            <strong>
                              {shiftPositionFound.slotsTotal -
                                shiftPositionFound.slotsFilled}
                            </strong>{" "}
                            openings available for{" "}
                            <strong>{shiftPositionFound.positionName}</strong>
                          </SnackbarText>,
                          {
                            variant: "warning",
                          }
                        );
                      }
                    }}
                  >
                    {positionListDisplay}
                  </Select>
                  {errors.timePositionIdShift && (
                    <FormHelperText error>
                      {errors.timePositionIdShift.message}
                    </FormHelperText>
                  )}
                </FormControl>
              )}
              rules={{
                required: "Position is required",
              }}
            />
          </Grid>

          {/* training */}
          {trainingDisplay}

          {/* position details — when a position has no description of its own,
              fall back to the shift description so the sign-up pop-up never
              shows a blank/"Not available." field (per Chipper 2026-06-15) */}
          {timePositionIdShiftWatch &&
            (() => {
              const positionDetails = positionList.find(
                (shiftPositionItem) =>
                  shiftPositionItem.timePositionId === timePositionIdShiftWatch
              )?.positionDetails;
              const detailsText =
                positionDetails && positionDetails.trim()
                  ? positionDetails
                  : details || "Not available.";
              return (
                <Grid size={12}>
                  <Typography gutterBottom>Position Details:</Typography>
                  <FormattedText text={detailsText} />
                </Grid>
              );
            })()}
        </Grid>
        <DialogActions>
          <Button
            disabled={isMutating}
            startIcon={<CloseIcon />}
            onClick={handleDialogClose}
            type="button"
            variant="outlined"
          >
            Cancel
          </Button>
          <Button
            disabled={
              Object.keys(errors).length > 0 ||
              isMutating ||
              (Boolean(switchFrom?.critical) && !isAcknowledged)
            }
            startIcon={
              isMutating ? (
                <CircularProgress size="1rem" />
              ) : (
                <PersonAddAlt1Icon />
              )
            }
            type="submit"
            variant="contained"
          >
            {switchFrom
              ? title
              : addsOthers
                ? "Add volunteer"
                : "Add this shift"}
          </Button>
        </DialogActions>
      </form>
    </DialogContainer>
  );
};
