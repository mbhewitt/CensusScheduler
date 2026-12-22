"use client";

import {
  Chat as ChatIcon,
  Edit as EditIcon,
  Groups3 as Groups3Icon,
  ManageAccounts as ManageAccountsIcon,
  MoreHoriz as MoreHorizIcon,
  PersonAddAlt1 as PersonAddAlt1Icon,
  PersonRemove as PersonRemoveIcon,
  Star as StarIcon,
  WorkHistory as WorkHistoryIcon,
} from "@mui/icons-material";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Container,
  Divider,
  Grid,
  IconButton,
  ListItemIcon,
  ListItemText,
  MenuItem,
  MenuList,
  Stack,
  Switch,
  Typography,
  useMediaQuery,
} from "@mui/material";
import dayjs from "dayjs";
import Link from "next/link";
import { useSnackbar } from "notistack";
import { Fragment, useContext, useEffect, useState } from "react";
import { io } from "socket.io-client";
import useSWR, { KeyedMutator } from "swr";
import useSWRMutation from "swr/mutation";

import { FormattedText } from "@/components/general/FormattedText";
import { CloseOut } from "@/app/shifts/[timeId]/volunteers/CloseOut";
import {
  NotesButton,
  relevantNotes,
  RosterNotesDialog,
} from "@/app/shifts/[timeId]/volunteers/RosterNotes";
import { ShiftChecklist } from "@/app/shifts/[timeId]/volunteers/ShiftChecklist";
import { ShiftNotes } from "@/app/shifts/[timeId]/volunteers/ShiftNotes";
import { ShiftVolunteersDialogAdd } from "@/app/shifts/[timeId]/volunteers/ShiftVolunteersDialogAdd";
import { ShiftVolunteersDialogEdit } from "@/app/shifts/[timeId]/volunteers/ShiftVolunteersDialogEdit";
import { ShiftVolunteersDialogRemove } from "@/app/shifts/[timeId]/volunteers/ShiftVolunteersDialogRemove";
import { ShiftVolunteersDialogReview } from "@/app/shifts/[timeId]/volunteers/ShiftVolunteersDialogReview";
import { BreadcrumbsNav } from "@/components/general/BreadcrumbsNav";
import { DataTable } from "@/components/general/DataTable";
import { ErrorPage } from "@/components/general/ErrorPage";
import { Loading } from "@/components/general/Loading";
import { MoreMenu } from "@/components/general/MoreMenu";
import { ShareButton } from "@/components/general/ShareButton";
import { SnackbarText } from "@/components/general/SnackbarText";
import { Hero } from "@/components/layout/Hero";
import type { IReqSwitchValues, ISwitchValues } from "@/components/types";
import { DraftBanner } from "@/components/drafts/DraftBanner";
import type {
  IResShiftPositionCountItem,
  IResShiftVolunteerInformation,
  IResShiftVolunteerRowItem,
} from "@/components/types/shifts";
import {
  ADD_SHIFT_VOLUNTEER_RES,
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
import { useNow } from "@/hooks/useNow";
import { DeveloperModeContext } from "@/state/developer-mode/context";
import { SessionContext } from "@/state/session/context";
import {
  checkIsAdmin,
  checkIsAuthenticated,
  checkIsSuperAdmin,
} from "@/utils/checkIsRoleExist";
import { confirmUncheckIn } from "@/utils/confirmUncheckIn";
import { fetcherGet, fetcherTrigger } from "@/utils/fetcher";
import { formatDateName, formatTime } from "@/utils/formatDateTime";
import { getCheckInType, isCheckInWindowOpen } from "@/utils/getCheckInType";
import {
  setCellHeaderPropsCenter,
  setCellPropsCenter,
} from "@/utils/setCellPropsCenter";

enum DialogList {
  Add,
  Remove,
  Review,
}
interface IShiftVolunteersProps {
  timeId: number;
}
interface IDialogCurrentState {
  dialogItem: number;
  shift: {
    critical: boolean;
    positionName: string;
    timePositionId: number;
  };
  volunteer: {
    notes: string;
    playaName: string;
    rating: null | number;
    shiftboardId: number;
    worldName: string;
  };
}

const BS_UNSIGNED_TEXT = "Has not signed Behavioral Standards";
// #848: signed up before an exclusion role hid this shift from them
const EXCLUDED_TEXT = "(excluded)";

const socket = io();
export const ShiftVolunteers = ({
  timeId: timeIdParam,
}: IShiftVolunteersProps) => {
  // context
  // ------------------------------------------------------------
  const {
    developerModeState: { accountType },
  } = useContext(DeveloperModeContext);
  // Live, ticking "now" (respects the dev-mode clock override). Reading the
  // frozen developer-mode dateTime directly left the check-in window stuck at
  // page-load time, so boxes never appeared until a reload (Chipper 2026-09-08).
  const now = useNow();
  const {
    sessionState: {
      settings: { isAuthenticated: isAuthenticatedSession },
      user: { roleList, shiftboardId },
    },
  } = useContext(SessionContext);
  // On-playa (walk-up) mode lets non-admins check people in / add during a
  // shift; off-playa those are admin-only. A provisioned tablet counts as
  // on-playa (matches the server gate isOnPlayaRequest). undefined→false while
  // the device check resolves, so the walk-up affordances just appear a beat
  // later on a tablet rather than flashing wrong.
  const isOnPlaya = useIsOnPlaya() === true;

  // state
  // ------------------------------------------------------------
  const [dialogCurrent, setDialogCurrent] = useState<IDialogCurrentState>({
    dialogItem: 0,
    shift: {
      critical: false,
      positionName: "",
      timePositionId: 0,
    },
    volunteer: {
      notes: "",
      playaName: "",
      rating: null,
      shiftboardId: 0,
      worldName: "",
    },
  });
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  // #765: whose notes are open; null = the roster digest
  const [notesFor, setNotesFor] = useState<null | number>(null);
  const [isNotesOpen, setIsNotesOpen] = useState(false);

  // fetching, mutation, and revalidation
  // ------------------------------------------------------------
  const {
    data: dataShiftVolunteersItem,
    error: errorShiftVolunteersItem,
    mutate: mutateShiftVolunteersItem,
  }: {
    data: IResShiftVolunteerInformation;
    error: Error | undefined;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    mutate: KeyedMutator<any>;
  } = useSWR(`/api/shifts/${timeIdParam}/volunteers`, fetcherGet);
  const { trigger } = useSWRMutation(
    `/api/shifts/${timeIdParam}/volunteers`,
    fetcherTrigger
  );

  // other hooks
  // ------------------------------------------------------------
  const { enqueueSnackbar } = useSnackbar();
  // match the same 600px breakpoint the shared DataTable switches at
  const isMobile = useMediaQuery("(max-width:600px)");

  // side effects
  // ------------------------------------------------------------
  // listen for socket events
  useEffect(() => {
    (async () => {
      try {
        await fetch("/api/socket");

        socket.on(
          ADD_SHIFT_VOLUNTEER_RES,
          ({
            bsSigned,
            isCheckedIn,
            notes,
            playaName,
            positionName,
            rating,
            shiftboardId,
            timePositionId,
            worldName,
          }) => {
            if (dataShiftVolunteersItem) {
              const dataMutate = structuredClone(dataShiftVolunteersItem);
              dataMutate.volunteerList.push({
                bsSigned,
                canReview: false,
                // socket payload has no critical flag; mutate() revalidates
                // right after, which fills in the real value
                critical: false,
                isCheckedIn,
                isExcluded: false,
                notes,
                pastReviews: [],
                personNotes: [],
                playaName,
                positionName,
                rating,
                shiftboardId,
                timePositionId,
                worldName,
                written: null,
              });

              mutateShiftVolunteersItem(dataMutate);
            }
          }
        );
        socket.on(
          TOGGLE_CHECK_IN_RES,
          ({
            checked,
            shiftboardId,
          }: {
            checked: boolean;
            shiftboardId: number;
          }) => {
            if (dataShiftVolunteersItem) {
              const dataMutate = structuredClone(dataShiftVolunteersItem);
              const shiftVolunteerItemUpdate = dataMutate.volunteerList.find(
                (volunteerItem: IResShiftVolunteerRowItem) =>
                  volunteerItem.shiftboardId === shiftboardId
              );
              if (shiftVolunteerItemUpdate) {
                shiftVolunteerItemUpdate.isCheckedIn = checked;
              }

              mutateShiftVolunteersItem(dataMutate);
            }
          }
        );
        // #940: carries no review; refetch what this viewer may see
        socket.on(UPDATE_REVIEW_RES, () => {
          mutateShiftVolunteersItem();
        });
        socket.on(REMOVE_SHIFT_VOLUNTEER_RES, ({ shiftboardId }) => {
          if (dataShiftVolunteersItem) {
            const dataMutate = structuredClone(dataShiftVolunteersItem);
            const volunteerListNew = dataMutate.volunteerList.filter(
              (volunteerItem: IResShiftVolunteerRowItem) =>
                volunteerItem.shiftboardId !== shiftboardId
            );
            dataMutate.volunteerList = volunteerListNew;

            mutateShiftVolunteersItem(dataMutate);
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
  }, [dataShiftVolunteersItem, enqueueSnackbar, mutateShiftVolunteersItem]);

  // logic
  // ------------------------------------------------------------
  if (errorShiftVolunteersItem) return <ErrorPage />;
  if (!dataShiftVolunteersItem) return <Loading />;

  const isAuthenticated = checkIsAuthenticated(
    accountType,
    isAuthenticatedSession
  );
  const isAdmin = checkIsAdmin(accountType, roleList);
  // #940: the server says what this viewer may do to others on this shift
  const can = dataShiftVolunteersItem.can;
  const hasReviewColumn = dataShiftVolunteersItem.volunteerList.some(
    (v) => v.canReview || v.personNotes.length || v.pastReviews.length
  );
  // one entry per person, however many positions they hold
  const people = [
    ...new Map(
      dataShiftVolunteersItem.volunteerList.map((v) => [v.shiftboardId, v])
    ).values(),
  ];
  const toRead = people.filter((v) => relevantNotes(v).length > 0);
  const openNotes = (id: null | number) => {
    setNotesFor(id);
    setIsNotesOpen(true);
  };
  const isSuperAdmin = checkIsSuperAdmin(accountType, roleList);

  const handleCheckInToggle = async ({
    shift: { positionName, timePositionId },
    volunteer: { isCheckedIn, playaName, shiftboardId, worldName },
  }: ISwitchValues) => {
    if (!confirmUncheckIn(isCheckedIn, playaName, worldName, positionName)) {
      return;
    }
    const body: IReqSwitchValues = {
      isCheckedIn,
      shiftboardId,
      timePositionId,
      updateType: UPDATE_TYPE_CHECK_IN,
    };

    try {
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

  // evaluate the check-in type and available features
  const checkInType = getCheckInType({
    dateTime: now,
    endTime: dayjs(dataShiftVolunteersItem.shift.endTime),
    startTime: dayjs(dataShiftVolunteersItem.shift.startTime),
  });
  const isShiftCanceled = Boolean(dataShiftVolunteersItem.shift.canceled);
  // Whether the current viewer is already on this shift. Drives the share
  // message wording and hides the non-admin "Add this shift" self-signup
  // button (you can't add a shift you're already on).
  const isSignedUp =
    shiftboardId > 0 &&
    dataShiftVolunteersItem.volunteerList.some(
      (volunteerItem) => volunteerItem.shiftboardId === shiftboardId
    );
  let isVolunteerAddAvailable = false;
  let isCheckInAvailable = false;

  switch (checkInType) {
    case SHIFT_FUTURE: {
      // Admins add other volunteers; a non-admin self-signs-up, but only if
      // they're not already on the shift and a slot is open.
      isVolunteerAddAvailable =
        can.add ||
        (isAuthenticated &&
          !isSignedUp &&
          dataShiftVolunteersItem.positionList.some(
            (positionItem: IResShiftPositionCountItem) =>
              positionItem.slotsTotal - positionItem.slotsFilled > 0
          ));
      break;
    }
    case SHIFT_DURING: {
      // On-playa: whoever is running the shift can check people in and a
      // non-admin can still self-add unless already on it. Off-playa both are
      // admin-only (enforced server-side in the API route too).
      isVolunteerAddAvailable = can.add || (isOnPlaya && !isSignedUp);
      isCheckInAvailable = can.checkIn;
      break;
    }
    case SHIFT_PAST: {
      isVolunteerAddAvailable = can.add;
      isCheckInAvailable = can.checkIn;
      break;
    }
    default: {
      throw new Error(`Unknown check-in type: ${checkInType}`);
    }
  }
  // Canceled shifts: no one (including admins) can add volunteers
  // via this page — they have to flip the canceled flag back off
  // in the Update Time dialog first. Self-removes (the DataTable's
  // row-level remove buttons) are intentionally still available so
  // already-assigned volunteers can drop themselves, which fires
  // the cancellation .ics if they hadn't already gotten one.
  //
  // Check-in is NOT blocked here (Mew 2026-10-02: a canceled shift earns CSP
  // for ticket purposes only if the volunteer is marked as having shown up).
  // A shift can be canceled after people have already travelled to it, and the
  // lead still needs to record who turned up before sending them home —
  // otherwise that credit can never be awarded. The server already permits it:
  // the PATCH check-in path never consults st.canceled, only the POST add path
  // does (api/shifts/[timeId]/volunteers/index.ts: "Block adds on canceled
  // shifts"). Walk-up NO-login check-in stays blocked below.
  if (isShiftCanceled) {
    isVolunteerAddAvailable = false;
  }
  // Walk-up, NO-login check-in on a provisioned tablet: allowed only inside the
  // ±30-min-of-start window (the server enforces the same window). Authed users
  // keep the broader availability set above. Per Mew 2026-08-26 (option B).
  if (
    isOnPlaya &&
    !isAuthenticated &&
    !isShiftCanceled &&
    isCheckInWindowOpen(dayjs(dataShiftVolunteersItem.shift.startTime), now)
  ) {
    isCheckInAvailable = true;
  }
  // Non-admins may remove THEMSELVES from a future/during shift — mirrors the
  // account page (past shifts stay admin-only). Canceled shifts intentionally
  // still allow self-removal (see the comment above). Admins keep the full
  // remove-anyone menu.
  const isSelfRemoveAvailable = (rowShiftboardId: number): boolean =>
    isAuthenticated &&
    rowShiftboardId === shiftboardId &&
    checkInType !== SHIFT_PAST;

  // prepare datatable positions
  const columnListPositions = [
    {
      name: "Name",
      options: { sortThirdClickReset: true },
    },
    {
      name: "Filled / Total",
      options: {
        sort: false,
      },
    },
    {
      name: "CSP",
      options: {
        filter: false,
        sort: false,
      },
    },
  ];
  const dataTablePositions = dataShiftVolunteersItem.positionList.map(
    ({
      csp,
      positionName,
      slotsFilled,
      slotsTotal,
    }: IResShiftPositionCountItem) => {
      return [positionName, `${slotsFilled} / ${slotsTotal}`, csp];
    }
  );
  const optionListCustomPositions = {
    filter: false,
    pagination: false,
    search: false,
    // No default sortOrder: the API already returns positions in priority
    // order (lead first, then non-lead critical, then the rest alphabetically).
    // Column headers stay clickable for ad-hoc re-sorting.
  };

  // prepare datatable volunteers
  const columnListVolunteers = [
    {
      name: "Playa name",
      options: { filter: false, sortThirdClickReset: true },
    },
    {
      name: "Default world name",
      options: { filter: false, sortThirdClickReset: true },
    },
    { name: "Position", options: { sortThirdClickReset: true } },
    {
      name: "Check in",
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
    columnListVolunteers.push({
      name: "Behavioral Standards",
      options: { filter: false, sortThirdClickReset: true },
    });
  }
  if (hasReviewColumn) {
    columnListVolunteers.push({
      name: "Review",
      options: {
        filter: false,
        searchable: false,
        setCellHeaderProps: setCellHeaderPropsCenter,
        setCellProps: setCellPropsCenter,
        sort: false,
      },
    });
  }
  // Actions column: admins always get it (remove anyone); a non-admin gets it
  // only when their own removable row is on the roster. Row arrays below must
  // stay in lockstep with the pushed columns — MUIDataTable maps cells to
  // columns by index and silently drops extras.
  const hasActionsColumn =
    can.remove || (isSignedUp && isSelfRemoveAvailable(shiftboardId));
  if (hasActionsColumn) {
    columnListVolunteers.push({
      name: can.remove ? "Roster actions" : "Actions",
      options: {
        filter: false,
        searchable: false,
        setCellHeaderProps: setCellHeaderPropsCenter,
        setCellProps: setCellPropsCenter,
        sort: false,
      },
    });
  }
  const dataTableVolunteers = dataShiftVolunteersItem.volunteerList.map(
    ({
      bsSigned,
      canReview,
      critical,
      isCheckedIn,
      isExcluded,
      notes,
      playaName,
      positionName,
      rating,
      shiftboardId,
      timePositionId,
      worldName,
    }: IResShiftVolunteerRowItem) => {
      // MUIDataTable maps cells to columns by index (extras are silently
      // dropped), so this array must mirror the columnListVolunteers pushes:
      // review cell only when admin, actions cell only when the column exists.
      const row: React.ReactNode[] = [
        playaName,
        worldName,
        isExcluded ? `${positionName} ${EXCLUDED_TEXT}` : positionName,
        // Check-in only appears once the shift's check-in window is open
        // (getCheckInType !== SHIFT_FUTURE); before that it's meaningless.
        isCheckInAvailable ? (
          <Switch
            checked={isCheckedIn}
            onChange={(event) =>
              handleCheckInToggle({
                shift: {
                  positionName,
                  timePositionId,
                },
                volunteer: {
                  isCheckedIn: event.target.checked,
                  playaName,
                  shiftboardId,
                  worldName,
                },
              })
            }
            key={`${shiftboardId}-shift-volunteer`}
          />
        ) : (
          ""
        ),
      ];
      if (isAdmin) row.push(bsSigned ? "" : BS_UNSIGNED_TEXT);
      if (hasReviewColumn) {
        // Reviews are available to admins/leads AT ANY TIME — especially AFTER
        // the shift, which is exactly when the lead nudge email asks for them.
        // NOT tied to isCheckInAvailable / the check-in clock: a stale or frozen
        // clock (#739) must never hide the review control, and reviewing has no
        // walk-up window the way check-in does. See #749.
        const person = dataShiftVolunteersItem.volunteerList.find(
          (v) =>
            v.shiftboardId === shiftboardId &&
            v.timePositionId === timePositionId
        )!;
        row.push(
          <Stack
            alignItems="center"
            direction="row"
            justifyContent="center"
            key={`${shiftboardId}-reviews`}
          >
            <NotesButton
              onClick={() => openNotes(shiftboardId)}
              person={person}
            />
            {canReview && (
            <IconButton
              aria-label="Review"
              onClick={() => {
                setDialogCurrent({
                  dialogItem: DialogList.Review,
                  shift: {
                    critical,
                    positionName,
                    timePositionId,
                  },
                  volunteer: {
                    notes,
                    playaName,
                    rating,
                    shiftboardId,
                    worldName,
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
          </Stack>
        );
      }
      if (hasActionsColumn) {
        row.push(
          (can.remove || isSelfRemoveAvailable(shiftboardId)) && (
            <MoreMenu
              Icon={<MoreHorizIcon />}
              key={`${shiftboardId}-menu`}
              MenuList={
                <MenuList>
                  {isAdmin && (
                    <Link href={`/volunteers/${shiftboardId}/info`}>
                      <MenuItem>
                        <ListItemIcon>
                          <ManageAccountsIcon />
                        </ListItemIcon>
                        <ListItemText>View account</ListItemText>
                      </MenuItem>
                    </Link>
                  )}
                  <MenuItem
                    onClick={() => {
                      setDialogCurrent({
                        dialogItem: DialogList.Remove,
                        shift: {
                          critical,
                          positionName,
                          timePositionId,
                        },
                        volunteer: {
                          notes: "",
                          playaName,
                          rating: null,
                          shiftboardId,
                          worldName,
                        },
                      });
                      setIsDialogOpen(true);
                    }}
                  >
                    <ListItemIcon>
                      <PersonRemoveIcon />
                    </ListItemIcon>
                    <ListItemText>
                      {can.remove ? "Remove volunteer" : "Remove shift"}
                    </ListItemText>
                  </MenuItem>
                </MenuList>
              }
            />
          )
        );
      }
      return row;
    }
  );
  const optionListCustomVolunteers = {
    // No default sortOrder: the API already returns the roster in priority
    // order (lead positions first, then non-lead critical, then the rest by
    // playa name). Column headers stay clickable for ad-hoc re-sorting.
  };

  // render
  // ------------------------------------------------------------
  return (
    <>
      <Hero
        imageStyles={{
          backgroundImage: "url(/banners/databeast-volunteers-waving.jpg)",
          backgroundSize: "cover",
        }}
        text="Shift Detail"
      />
      <Container component="main">
        <DraftBanner
          prefix={`/api/shifts/types/${dataShiftVolunteersItem.shift.typeId}/times/${timeIdParam}`}
        />
        {isAdmin && (
          <Box component="section">
            <BreadcrumbsNav>
              <Link href="/shifts">
                <Typography
                  sx={{
                    alignItems: "center",
                    display: "flex",
                  }}
                >
                  <WorkHistoryIcon sx={{ mr: 0.5 }} />
                  Shifts
                </Typography>
              </Link>
              <Typography
                sx={{
                  alignItems: "center",
                  display: "flex",
                }}
              >
                <Groups3Icon sx={{ mr: 0.5 }} />
                Shift Detail
              </Typography>
            </BreadcrumbsNav>
          </Box>
        )}
        <Box component="section">
          {isShiftCanceled && (
            <Alert
              severity="error"
              sx={{ mb: 2, "& .MuiAlert-message": { fontWeight: 700 } }}
            >
              CANCELED — this shift has been canceled. New assignments are
              disabled. Volunteers already on the shift can still remove
              themselves, and leads can still check in anyone who turned up.
            </Alert>
          )}
          <Box>
            <Typography
              component="h2"
              variant="h4"
              sx={{
                mb: 2,
                ...(isShiftCanceled && {
                  color: "text.disabled",
                  textDecoration: "line-through",
                }),
              }}
            >
              {formatDateName(
                dataShiftVolunteersItem.shift.date,
                dataShiftVolunteersItem.shift.dateName
              )}
              <br />
              {formatTime(
                dataShiftVolunteersItem.shift.startTime,
                dataShiftVolunteersItem.shift.endTime
              )}
              <br />
              {dataShiftVolunteersItem.shift.typeName}
            </Typography>
            {isSuperAdmin && (
              <>
                <Button
                  onClick={() => setIsEditOpen(true)}
                  size="small"
                  startIcon={<EditIcon />}
                  sx={{ mb: 2 }}
                  variant="outlined"
                >
                  Edit this shift
                </Button>
                <ShiftVolunteersDialogEdit
                  data={dataShiftVolunteersItem}
                  handleDialogClose={() => setIsEditOpen(false)}
                  handleSaved={() => mutateShiftVolunteersItem()}
                  isDialogOpen={isEditOpen}
                  timeId={Number(timeIdParam)}
                />
              </>
            )}
          </Box>
          {!isShiftCanceled && (
            // Add-this-shift is the primary action and sits on top (Chipper
            // 2026-08-07): the signup button was buried down by the Volunteers
            // table, so on mobile the only prominent button volunteers saw was
            // Share and they couldn't find how to add themselves. Add is the big
            // filled button; Share sits underneath as a quiet text button (with
            // the standard Material share icon) so it reads as the lesser action.
            <Stack
              direction="column"
              spacing={0.5}
              useFlexGap
              alignItems="flex-start"
              sx={{ mb: 2 }}
            >
              <Button
                disabled={!isVolunteerAddAvailable}
                onClick={() => {
                  setDialogCurrent({
                    dialogItem: DialogList.Add,
                    shift: {
                      critical: false,
                      positionName: "",
                      timePositionId: 0,
                    },
                    volunteer: {
                      notes: "",
                      playaName: "",
                      rating: null,
                      shiftboardId: 0,
                      worldName: "",
                    },
                  });
                  setIsDialogOpen(true);
                }}
                size="large"
                startIcon={<PersonAddAlt1Icon />}
                type="button"
                variant="contained"
              >
                {can.add ? "Add volunteer" : "Add this shift"}
              </Button>
              <ShareButton
                title="Black Rock City Census shift"
                text={
                  isSignedUp
                    ? "I just signed up for this Black Rock City Census shift on playa. Come join me!"
                    : "Check out this Black Rock City Census shift on playa!"
                }
                path={`/shifts/${timeIdParam}/volunteers`}
                label="Share this shift"
                variant="text"
                color="inherit"
                size="small"
              />
            </Stack>
          )}
          {can.cancel && (
            // #940 R7: whoever may cancel this shift (on playa its leads,
            // VCs, Managers) does it here, right away
            <Button
              color={isShiftCanceled ? "primary" : "error"}
              onClick={async () => {
                if (
                  !window.confirm(
                    isShiftCanceled
                      ? "Restore this shift? Everyone on it is emailed."
                      : "Cancel this shift? Everyone on it is emailed."
                  )
                ) {
                  return;
                }
                try {
                  await fetcherTrigger(`/api/shifts/${timeIdParam}/cancel`, {
                    arg: {
                      body: { canceled: !isShiftCanceled },
                      method: "PATCH",
                    },
                  });
                  mutateShiftVolunteersItem();
                } catch (error) {
                  if (error instanceof Error) {
                    enqueueSnackbar(error.message, { variant: "error" });
                  }
                }
              }}
              size="small"
              sx={{ mb: 2 }}
              variant="outlined"
            >
              {isShiftCanceled ? "Restore shift" : "Cancel shift"}
            </Button>
          )}
          {/*
           * Suppress any row whose right-column value is empty so we
           * don't render a lonely "Meal" or "Notes" label with nothing
           * after it (closes #234). Especially relevant for "Meal" —
           * Chipper: don't rub it in that a shift earns no meal. If
           * none of the three has content the whole Card collapses.
           */}
          {(() => {
            const detailRows = [
              {
                label: "Details",
                value: dataShiftVolunteersItem.shift.details,
              },
              { label: "Meal", value: dataShiftVolunteersItem.shift.meal },
              { label: "Notes", value: dataShiftVolunteersItem.shift.notes },
            ].filter((row) => row.value && String(row.value).trim() !== "");
            if (detailRows.length === 0) return null;
            return (
              <Card sx={{ mb: 2 }}>
                <CardContent>
                  <Grid container>
                    {detailRows.map((row, index) => (
                      <Fragment key={row.label}>
                        {index > 0 && (
                          <Grid size={12}>
                            <Divider sx={{ my: 2 }} />
                          </Grid>
                        )}
                        <Grid size={{ xs: 12, sm: 2 }}>
                          <Typography component="h3" variant="h6">
                            {row.label}
                          </Typography>
                        </Grid>
                        <Grid size={{ xs: 12, sm: 10 }}>
                          <FormattedText text={String(row.value)} />
                        </Grid>
                      </Fragment>
                    ))}
                  </Grid>
                </CardContent>
              </Card>
            );
          })()}
          {isAuthenticated && <ShiftChecklist timeId={Number(timeIdParam)} />}
          {can.viewNotes && <ShiftNotes timeId={Number(timeIdParam)} />}
        </Box>
        <Box component="section">
          <Typography component="h2" variant="h4" sx={{ mb: 2 }}>
            Positions
          </Typography>
          {isMobile ? (
            <Stack spacing={1}>
              {dataShiftVolunteersItem.positionList.map(
                ({
                  csp,
                  positionName,
                  slotsFilled,
                  slotsTotal,
                }: IResShiftPositionCountItem) => (
                  <Box
                    key={`${positionName}-position-card`}
                    sx={{
                      bgcolor: "background.paper",
                      border: 1,
                      borderColor: "divider",
                      borderRadius: 1,
                      px: 2,
                      py: 1,
                    }}
                  >
                    {/* line 1: position name (bold) */}
                    <Typography sx={{ fontWeight: 700 }}>
                      {positionName}
                    </Typography>
                    {/* line 2: filled / total + CSP (secondary, no labels) */}
                    <Typography
                      variant="body2"
                      sx={{ color: "text.secondary" }}
                    >
                      {slotsFilled} / {slotsTotal} · CSP {csp}
                    </Typography>
                  </Box>
                )
              )}
            </Stack>
          ) : (
            <DataTable
              columnList={columnListPositions}
              dataTable={dataTablePositions}
              optionListCustom={optionListCustomPositions}
            />
          )}
        </Box>
        <Box component="section">
          {/* Add-volunteer button moved to the top of the page (next to the
              shift details) so it's the first thing seen; see the Stack above. */}
          <Typography component="h2" variant="h4" sx={{ mb: 2 }}>
            Volunteers
          </Typography>
          {toRead.length > 0 && (
            <Button
              color="warning"
              onClick={() => openNotes(null)}
              size="large"
              startIcon={<StarIcon />}
              sx={{ mb: 2 }}
              variant="outlined"
            >
              Notes to read for {toRead.length}{" "}
              {toRead.length === 1 ? "volunteer" : "volunteers"}
            </Button>
          )}
          {isMobile ? (
            <Stack spacing={1}>
              {dataShiftVolunteersItem.volunteerList.map(
                ({
                  bsSigned,
                  canReview,
                  critical,
                  isCheckedIn,
                  isExcluded,
                  notes,
                  playaName,
                  positionName,
                  rating,
                  shiftboardId,
                  timePositionId,
                  worldName,
                }: IResShiftVolunteerRowItem) => (
                  <Box
                    key={`${shiftboardId}-shift-volunteer-card`}
                    sx={{
                      bgcolor: "background.paper",
                      border: 1,
                      borderColor: "divider",
                      borderRadius: 1,
                      px: 2,
                      py: 1,
                    }}
                  >
                    {/* line 1: playa name (bold) + world name (secondary) */}
                    <Typography sx={{ fontWeight: 700 }}>
                      {playaName}
                      {worldName && worldName !== playaName && (
                        <Typography
                          component="span"
                          variant="caption"
                          sx={{ color: "text.secondary", ml: 1 }}
                        >
                          &quot;{worldName}&quot;
                        </Typography>
                      )}
                    </Typography>
                    {isAdmin && !bsSigned && (
                      <Typography color="warning.main" variant="caption">
                        {BS_UNSIGNED_TEXT}
                      </Typography>
                    )}
                    {/* line 2: position (secondary) + inline controls */}
                    <Stack
                      alignItems="center"
                      direction="row"
                      justifyContent="space-between"
                    >
                      <Typography
                        variant="body2"
                        sx={{ color: "text.secondary" }}
                      >
                        {positionName}
                        {isExcluded && ` ${EXCLUDED_TEXT}`}
                      </Typography>
                      <Stack alignItems="center" direction="row">
                        {isCheckInAvailable && (
                          <Switch
                            checked={isCheckedIn}
                            onChange={(event) =>
                              handleCheckInToggle({
                                shift: {
                                  positionName,
                                  timePositionId,
                                },
                                volunteer: {
                                  isCheckedIn: event.target.checked,
                                  playaName,
                                  shiftboardId,
                                  worldName,
                                },
                              })
                            }
                          />
                        )}
                        {/* Reviews available any time (see #749) — not gated on
                            the check-in clock, so tablets can review after a
                            shift / when the clock is stale. */}
                        {canReview && (
                          <IconButton
                            aria-label="Review"
                            onClick={() => {
                              setDialogCurrent({
                                dialogItem: DialogList.Review,
                                shift: {
                                  critical,
                                  positionName,
                                  timePositionId,
                                },
                                volunteer: {
                                  notes,
                                  playaName,
                                  rating,
                                  shiftboardId,
                                  worldName,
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
                        <NotesButton
                          onClick={() => openNotes(shiftboardId)}
                          person={
                            dataShiftVolunteersItem.volunteerList.find(
                              (v) =>
                                v.shiftboardId === shiftboardId &&
                                v.timePositionId === timePositionId
                            )!
                          }
                        />
                        {(can.remove ||
                          isSelfRemoveAvailable(shiftboardId)) && (
                          <MoreMenu
                            Icon={<MoreHorizIcon />}
                            MenuList={
                              <MenuList>
                                {isAdmin && (
                                  <Link
                                    href={`/volunteers/${shiftboardId}/info`}
                                  >
                                    <MenuItem>
                                      <ListItemIcon>
                                        <ManageAccountsIcon />
                                      </ListItemIcon>
                                      <ListItemText>View account</ListItemText>
                                    </MenuItem>
                                  </Link>
                                )}
                                <MenuItem
                                  onClick={() => {
                                    setDialogCurrent({
                                      dialogItem: DialogList.Remove,
                                      shift: {
                                        critical,
                                        positionName,
                                        timePositionId,
                                      },
                                      volunteer: {
                                        notes: "",
                                        playaName,
                                        rating: null,
                                        shiftboardId,
                                        worldName,
                                      },
                                    });
                                    setIsDialogOpen(true);
                                  }}
                                >
                                  <ListItemIcon>
                                    <PersonRemoveIcon />
                                  </ListItemIcon>
                                  <ListItemText>
                                    {can.remove
                                      ? "Remove volunteer"
                                      : "Remove shift"}
                                  </ListItemText>
                                </MenuItem>
                              </MenuList>
                            }
                          />
                        )}
                      </Stack>
                    </Stack>
                  </Box>
                )
              )}
            </Stack>
          ) : (
            <DataTable
              columnList={columnListVolunteers}
              dataTable={dataTableVolunteers}
              optionListCustom={optionListCustomVolunteers}
            />
          )}
        </Box>

        {/* #763: the last thing a lead does */}
        {can.viewNotes && (
          <Box component="section" sx={{ mt: 2 }}>
            <CloseOut
              onReview={({
                critical,
                notes,
                playaName,
                positionName,
                rating,
                shiftboardId,
                timePositionId,
                worldName,
              }) => {
                setDialogCurrent({
                  dialogItem: DialogList.Review,
                  shift: { critical, positionName, timePositionId },
                  volunteer: {
                    notes,
                    playaName,
                    rating,
                    shiftboardId,
                    worldName,
                  },
                });
                setIsDialogOpen(true);
              }}
              timeId={Number(timeIdParam)}
              volunteerList={dataShiftVolunteersItem.volunteerList}
            />
          </Box>
        )}

        {/* add dialog */}
        <ShiftVolunteersDialogAdd
          checkInType={checkInType}
          handleDialogClose={() => setIsDialogOpen(false)}
          isDialogOpen={
            dialogCurrent.dialogItem === DialogList.Add && isDialogOpen
          }
          shiftVolunteersItem={{
            ...dataShiftVolunteersItem,
            timeId: timeIdParam,
          }}
        />

        {/* remove dialog */}
        <ShiftVolunteersDialogRemove
          handleDialogClose={() => setIsDialogOpen(false)}
          isDialogOpen={
            dialogCurrent.dialogItem === DialogList.Remove && isDialogOpen
          }
          shift={{ ...dialogCurrent.shift, timeId: timeIdParam }}
          volunteer={dialogCurrent.volunteer}
        />

        <RosterNotesDialog
          isDialogOpen={isNotesOpen}
          isDigest={notesFor === null}
          onClose={() => setIsNotesOpen(false)}
          onSaved={() => mutateShiftVolunteersItem()}
          people={
            notesFor === null
              ? toRead
              : people.filter((v) => v.shiftboardId === notesFor)
          }
          timeId={Number(timeIdParam)}
        />

        {/* review dialog */}
        <ShiftVolunteersDialogReview
          handleDialogClose={() => setIsDialogOpen(false)}
          isDialogOpen={
            dialogCurrent.dialogItem === DialogList.Review && isDialogOpen
          }
          pastReviews={
            dataShiftVolunteersItem.volunteerList.find(
              (volunteerItem) =>
                volunteerItem.shiftboardId ===
                dialogCurrent.volunteer.shiftboardId
            )?.pastReviews ?? []
          }
          shift={{ ...dialogCurrent.shift, timeId: timeIdParam }}
          volunteer={dialogCurrent.volunteer}
          written={
            dataShiftVolunteersItem.volunteerList.find(
              (volunteerItem) =>
                volunteerItem.shiftboardId ===
                  dialogCurrent.volunteer.shiftboardId &&
                volunteerItem.timePositionId ===
                  dialogCurrent.shift.timePositionId
            )?.written ?? null
          }
        />
      </Container>
    </>
  );
};
