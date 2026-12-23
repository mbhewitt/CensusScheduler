"use client";

import {
  CheckBox as CheckBoxIcon,
  CheckBoxOutlineBlank as CheckBoxOutlineBlankIcon,
  Download as DownloadIcon,
  Edit as EditIcon,
  ExpandMore as ExpandMoreIcon,
  Link as LinkIcon,
  LinkOff as LinkOffIcon,
  LockReset as LockResetIcon,
  OpenInNew as OpenInNewIcon,
  RateReview as RateReviewIcon,
  VerifiedUser as VerifiedUserIcon,
} from "@mui/icons-material";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  CircularProgress,
  Container,
  FormControlLabel,
  Grid,
  LinearProgress,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  MenuItem,
  Select,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import Link from "next/link";

import { useIsOnPlaya } from "@/hooks/useIsOnPlaya";
import { trainingMaterialHref, WELCOME_HIVE_URL } from "@/lib/training";
import { useSnackbar } from "notistack";
import { useCallback, useContext, useEffect, useState } from "react";
import { Controller, SubmitHandler, useForm } from "react-hook-form";
import useSWR from "swr";
import useSWRMutation from "swr/mutation";

import { Refresher } from "@/app/training/Refresher";
import { PasscodeDialogUpdate } from "@/app/volunteers/[shiftboardId]/account/PasscodeDialogUpdate";
import { PasscodeReveal } from "@/app/volunteers/[shiftboardId]/account/PasscodeReveal";
import { VolunteerShifts } from "@/app/volunteers/[shiftboardId]/account/VolunteerShifts";
import { GetInvolved } from "@/app/volunteers/[shiftboardId]/info/GetInvolved";
import { LifetimeStats } from "@/app/volunteers/[shiftboardId]/info/LifetimeStats";
import { OfflineLink } from "@/components/general/OfflineLink";
import { BreadcrumbsNav } from "@/components/general/BreadcrumbsNav";
import { ErrorPage } from "@/components/general/ErrorPage";
import { Loading } from "@/components/general/Loading";
import { SnackbarText } from "@/components/general/SnackbarText";
import { helpChecklistPage } from "@/components/help/helpContent";
import { Hero } from "@/components/layout/Hero";
import type { IResVolunteerInfo } from "@/components/types/volunteer-info";
import type { IResRoleRowItem } from "@/components/types/roles";
import type { IForm } from "@/lib/forms";
import type {
  IResVolunteerAccount,
  IResVolunteerRoleItem,
} from "@/components/types/volunteers";
import {
  ARRIVAL_DATENAMES,
  ROLE_ADMIN_ID,
  ROLE_SUPER_ADMIN_ID,
} from "@/constants";
import { DeveloperModeContext } from "@/state/developer-mode/context";
import type { IResRefresher } from "@/lib/trainingRefresher";
import { SessionContext } from "@/state/session/context";
import { checkIsAdmin } from "@/utils/checkIsRoleExist";
import { fetcherGet, fetcherTrigger } from "@/utils/fetcher";

// human-readable display names for internal role identifiers
const ROLE_DISPLAY_NAMES: Record<string, string> = {
  CounterCultureCamp: "Camping with Counter Culture",
  CensusLabCamp: "Camping with Census Lab",
  CensusTicket: "Census Ticket",
  BurnerProfileUpdated: "Burner Profile Updated",
  OtherSAP: "Other SAP",
  TrainingCensusBasicsComplete: "Training: Census Basics",
  TrainingRandomSamplingComplete: "Training: Random Sampling",
  TrainingOutReachComplete: "Training: OutReach",
  TrainingDataEntryWizComplete: "Training: Data Entry Wiz",
  TrainingDataBeastDriverComplete: "Training: Data Beast Driver",
  TrainingWelcomeComplete: "Training: Welcome",
};

// format ISO date string to readable format like "Aug 17"
// Use UTC to avoid timezone offset shifting the displayed day
const formatDateDisplay = (isoDate: string): string => {
  const d = new Date(isoDate);
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
};

interface IVolunteerInfoProps {
  // set when rendered inside the avatar-menu pop-ups (Header)
  section?: "profile" | "settings";
  shiftboardId: number;
  // profile pop-up opened from the plans checklist item (#815): start in edit
  // mode, scrolled to the plans; Save closes it
  editPlans?: boolean;
  onClose?: () => void;
}

// datenames eligible for SAP (pre-opening)
const PRE_OPEN_DATENAMES = [
  "EarlyThur",
  "EarlyFri",
  "EarlyMan",
  "PreSun",
  "PreMon",
  "PreTue",
  "PreWed",
  "PreThur",
  "PreFri",
  "PreSat",
];

export const VolunteerInfo = ({
  section,
  shiftboardId,
  editPlans = false,
  onClose,
}: IVolunteerInfoProps) => {
  // context
  // ------------------------------------------------------------
  const {
    developerModeState: { accountType },
  } = useContext(DeveloperModeContext);
  const {
    sessionState: {
      user: { roleList: roleListSession, shiftboardId: shiftboardIdSession },
    },
  } = useContext(SessionContext);

  // Self-view = the viewer is the same volunteer whose /info page they
  // opened. Used to gate the passcode-reveal button so admins can't see
  // other volunteers' passcodes (they can still RESET via the Update
  // dialog, just can't read existing values). Per Mew 2026-05-25.
  const isSelfView = shiftboardIdSession === shiftboardId;

  // On-playa build OR a provisioned Lab tablet: Hive links don't load out
  // there, so training links point at the bundled copies instead (#335).
  const isOnPlaya = useIsOnPlaya() === true;

  // state
  // ------------------------------------------------------------
  const [showCompleted, setShowCompleted] = useState(false);
  const [isPasscodeDialogOpen, setIsPasscodeDialogOpen] = useState(false);
  const [isEditingPlans, setIsEditingPlans] = useState(editPlans);
  const scrollHere = useCallback(
    (node: HTMLElement | null) => node?.scrollIntoView(),
    []
  );

  // fetching, mutation, and revalidation
  // ------------------------------------------------------------
  const {
    data,
    error,
    mutate,
  }: {
    data: IResVolunteerInfo;
    error: Error | undefined;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    mutate: any;
  } = useSWR(`/api/volunteers/${shiftboardId}/info`, fetcherGet);
  const { trigger: triggerInfo } = useSWRMutation(
    `/api/volunteers/${shiftboardId}/info`,
    fetcherTrigger
  );
  const { trigger: triggerOtherSap } = useSWRMutation(
    `/api/volunteers/${shiftboardId}/info/other-sap`,
    fetcherTrigger
  );
  const { trigger: triggerProfileUpdated } = useSWRMutation(
    `/api/volunteers/${shiftboardId}/info/profile-updated`,
    fetcherTrigger
  );
  const { trigger: triggerEmailPreference } = useSWRMutation(
    `/api/volunteers/${shiftboardId}/info/email-preference`,
    fetcherTrigger
  );

  // account data (for admin sections: roles, notes, security)
  const {
    data: accountData,
    mutate: mutateAccount,
  }: {
    data: IResVolunteerAccount;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    mutate: any;
  } = useSWR(`/api/volunteers/${shiftboardId}/account`, fetcherGet);
  // spaced training refresher (#954): your own checklist only
  const { data: refresher, mutate: mutateRefresher } = useSWR<IResRefresher>(
    isSelfView ? "/api/training/refresher" : null,
    fetcherGet,
    { revalidateOnFocus: false }
  );
  const { data: hiddenItems } = useSWR<string[]>(
    "/api/content-calendar?hidden=1",
    fetcherGet
  );
  const { isMutating: isAccountMutating, trigger: triggerAccount } =
    useSWRMutation(`/api/volunteers/${shiftboardId}/account`, fetcherTrigger);

  // all roles (for admin role toggle)
  const {
    data: allRolesData,
  }: {
    data: IResRoleRowItem[];
  } = useSWR(`/api/roles`, fetcherGet);

  // yearly forms open now (#844), each a checklist item
  const { data: openForms }: { data: IForm[] | undefined } = useSWR(
    `/api/forms?for=${shiftboardId}`,
    fetcherGet
  );

  // other hooks
  // ------------------------------------------------------------
  const { control, handleSubmit, reset } = useForm({
    defaultValues: { notes: "" },
  });
  const { enqueueSnackbar } = useSnackbar();
  const theme = useTheme();

  // side effects
  // ------------------------------------------------------------
  useEffect(() => {
    if (accountData) {
      reset({ notes: accountData.notes ?? "" });
    }
  }, [accountData, reset]);
  // result of "Connect Discord" (?discord= set by /api/auth/discord/callback)
  useEffect(() => {
    const result = new URLSearchParams(window.location.search).get("discord");
    if (!result) return;
    const [text, variant] =
      result === "linked"
        ? ["Discord account connected", "success"]
        : result === "taken"
          ? [
              "That Discord account is already connected to another Census account",
              "error",
            ]
          : [
              "Discord account could not be connected. Please try again.",
              "error",
            ];
    enqueueSnackbar(<SnackbarText>{text}</SnackbarText>, {
      variant: variant as "success" | "error",
    });
    window.history.replaceState(null, "", window.location.pathname);
  }, [enqueueSnackbar]);

  // handlers
  // ------------------------------------------------------------
  const handleDiscordDisconnect = async () => {
    const res = await fetch(`/api/volunteers/${shiftboardId}/discord`, {
      method: "PUT",
      body: JSON.stringify({ discordUserId: null }),
    });
    enqueueSnackbar(
      <SnackbarText>
        {res.ok
          ? "Discord account disconnected"
          : "Discord account could not be disconnected"}
      </SnackbarText>,
      { variant: res.ok ? "success" : "error" }
    );
    mutateAccount();
  };
  const handleArrivalDateChange = useCallback(
    async (dateId: number | string) => {
      try {
        await triggerInfo({
          body: { arrivalDateId: dateId === "" ? null : Number(dateId) },
          method: "PATCH",
        });
        mutate();
        enqueueSnackbar(
          <SnackbarText>
            Arrival date <strong>updated</strong>
          </SnackbarText>,
          { variant: "success" }
        );
      } catch (error) {
        if (error instanceof Error) {
          enqueueSnackbar(
            <SnackbarText>
              <strong>{error.message}</strong>
            </SnackbarText>,
            { persist: true, variant: "error" }
          );
        }
      }
    },
    [triggerInfo, mutate, enqueueSnackbar]
  );

  const handleOtherSapToggle = useCallback(
    async (hasOtherSap: boolean) => {
      try {
        await triggerOtherSap({
          body: { hasOtherSap },
          method: "POST",
        });
        mutate();
        enqueueSnackbar(
          <SnackbarText>
            Early entry status <strong>updated</strong>
          </SnackbarText>,
          { variant: "success" }
        );
      } catch (error) {
        if (error instanceof Error) {
          enqueueSnackbar(
            <SnackbarText>
              <strong>{error.message}</strong>
            </SnackbarText>,
            { persist: true, variant: "error" }
          );
        }
      }
    },
    [triggerOtherSap, mutate, enqueueSnackbar]
  );

  const handleEmailUnsubscribedToggle = useCallback(
    async (unsubscribed: boolean) => {
      try {
        await triggerEmailPreference({
          body: { unsubscribed },
          method: "POST",
        });
        mutate();
        enqueueSnackbar(
          <SnackbarText>
            Email preference <strong>updated</strong>
          </SnackbarText>,
          { variant: "success" }
        );
      } catch (error) {
        if (error instanceof Error) {
          enqueueSnackbar(
            <SnackbarText>
              <strong>{error.message}</strong>
            </SnackbarText>,
            { persist: true, variant: "error" }
          );
        }
      }
    },
    [triggerEmailPreference, mutate, enqueueSnackbar]
  );

  const handleLocationChange = useCallback(
    async (location: string) => {
      try {
        await triggerInfo({
          body: { location },
          method: "PATCH",
        });
        mutate();
        enqueueSnackbar(
          <SnackbarText>
            Camping location <strong>updated</strong>
          </SnackbarText>,
          { variant: "success" }
        );
      } catch (error) {
        if (error instanceof Error) {
          enqueueSnackbar(
            <SnackbarText>
              <strong>{error.message}</strong>
            </SnackbarText>,
            { persist: true, variant: "error" }
          );
        }
      }
    },
    [triggerInfo, mutate, enqueueSnackbar]
  );

  const handleProfileUpdatedToggle = useCallback(
    async (updated: boolean) => {
      try {
        await triggerProfileUpdated({
          body: { updated },
          method: "POST",
        });
        mutate();
        enqueueSnackbar(
          <SnackbarText>
            Burner Profile status <strong>updated</strong>
          </SnackbarText>,
          { variant: "success" }
        );
      } catch (error) {
        if (error instanceof Error) {
          enqueueSnackbar(
            <SnackbarText>
              <strong>{error.message}</strong>
            </SnackbarText>,
            { persist: true, variant: "error" }
          );
        }
      }
    },
    [triggerProfileUpdated, mutate, enqueueSnackbar]
  );

  // role toggle handler
  const handleRoleToggle = useCallback(
    async (roleId: number, roleName: string, hasRole: boolean) => {
      try {
        // NOTE: deliberately NOT setting Content-Type: application/json.
        // The /api/roles/[id]/volunteers handler does JSON.parse(req.body),
        // which only works when Next.js leaves req.body as a raw string. If
        // we set Content-Type: application/json, the pages-router middleware
        // auto-parses the body into an object and JSON.parse(<object>)
        // stringifies it via toString() → "[object Object]" → SyntaxError →
        // 500 → user sees "Failed to add role" snackbar. Every other endpoint
        // is called through fetcherTrigger, which also omits the header for
        // the same reason. (See PR #319.)
        const res = await fetch(`/api/roles/${roleId}/volunteers`, {
          method: hasRole ? "DELETE" : "POST",
          body: JSON.stringify({ shiftboardId }),
        });
        if (!res.ok) {
          throw new Error(`Failed to ${hasRole ? "remove" : "add"} role`);
        }
        mutateAccount();
        mutate();
        enqueueSnackbar(
          <SnackbarText>
            <strong>{roleName}</strong> has been{" "}
            <strong>{hasRole ? "removed" : "added"}</strong>
          </SnackbarText>,
          { variant: "success" }
        );
      } catch (error) {
        enqueueSnackbar(
          <SnackbarText>
            <strong>
              {error instanceof Error ? error.message : "An error occurred"}
            </strong>
          </SnackbarText>,
          { persist: true, variant: "error" }
        );
      }
    },
    [shiftboardId, mutate, mutateAccount, enqueueSnackbar]
  );

  // notes form submission
  const onNotesSubmit: SubmitHandler<{ notes: string }> = async (
    formValues
  ) => {
    try {
      await triggerAccount({
        body: { ...accountData, notes: formValues.notes },
        method: "PATCH",
      });
      enqueueSnackbar(
        <SnackbarText>
          Notes have been <strong>updated</strong>
        </SnackbarText>,
        { variant: "success" }
      );
    } catch (error) {
      if (error instanceof Error) {
        enqueueSnackbar(
          <SnackbarText>
            <strong>{error.message}</strong>
          </SnackbarText>,
          { persist: true, variant: "error" }
        );
      }
    }
  };

  // logic
  // ------------------------------------------------------------
  if (error) return <ErrorPage />;
  if (!data) return <Loading />;

  const {
    arrivalDate,
    arrivalAutoSet,
    behavioralStandardsSigned,
    burnerProfileUpdated,
    dates,
    emailUnsubscribed,
    hasPasscode,
    roles,
    roleThresholds,
    sapStatus,
    shifts,
    trainings,
    volunteer,
    welcomeComplete,
  } = data;

  // e.g. "Aug 25 (PreTue)" — date plus its event datename, for the SAP box.
  const sapDateLabel = sapStatus.earnedSapDate
    ? `${formatDateDisplay(sapStatus.earnedSapDate)}${
        sapStatus.earnedSapDatename ? ` (${sapStatus.earnedSapDatename})` : ""
      }`
    : "";

  const isAdmin = checkIsAdmin(accountType, roleListSession);
  const isPreOpen = arrivalDate
    ? PRE_OPEN_DATENAMES.includes(arrivalDate.datename)
    : false;
  const hasOtherSap = roles.includes("OtherSAP");
  const isStaff = roles.includes("Staff");

  // SAP download, shared by the SAP box and the SAP checklist item (#656).
  const sapDownloadButton = sapStatus.sapFile && (
    <Button
      href={`/api/volunteers/${shiftboardId}/sap/${sapStatus.sapFile.sapId}`}
      startIcon={<DownloadIcon />}
      variant="contained"
      size="small"
    >
      Download your SAP for {sapDateLabel}
    </Button>
  );

  // determine which checklist items are complete vs incomplete
  const checklistItems: {
    id: string;
    label: string;
    done: boolean;
    content: React.ReactNode;
  }[] = [];

  // SAP display now lives in its own always-visible box near the top (the
  // earnedSapDate Alert), not as a checklist item that hides once "done"
  // (per Mew 2026-07-27).

  // On-playa plans \u2014 arrival date, early entry, and camping now live INLINE in
  // this checklist item (#461) instead of a separate section at the top of the
  // page, so the checklist is the page's spine and volunteers aren't bounced
  // back up. Fields save on change; the item is expanded by default.
  const onPlayaFields = (
    <Box>
      {/* arrival date (off-playa only: moot once you're on playa, #646) */}
      {!isOnPlaya && (
        <Box sx={{ mb: 2 }}>
          <Typography sx={{ mb: 0.5 }} variant="subtitle2">
            Desired / Expected Arrival Date
          </Typography>
          {arrivalAutoSet && (
            <Alert severity="info" sx={{ mb: 1, fontWeight: "bold" }}>
              We set your arrival to the day before your first shift &mdash;
              change it below if you&rsquo;re arriving earlier.
            </Alert>
          )}
          <Select
            aria-label="Desired / Expected Arrival Date"
            displayEmpty
            onChange={(e) => handleArrivalDateChange(e.target.value)}
            size="small"
            sx={{ minWidth: { xs: "100%", sm: 300 } }}
            value={arrivalDate?.dateId ?? ""}
          >
            <MenuItem value="">
              <em>&mdash; Select &mdash;</em>
            </MenuItem>
            {dates
              .filter((d) => ARRIVAL_DATENAMES.includes(d.datename))
              .map((d) => (
                <MenuItem key={d.dateId} value={d.dateId}>
                  {d.datename} &mdash; {formatDateDisplay(d.date)}
                </MenuItem>
              ))}
          </Select>
        </Box>
      )}

      {/* early entry question (only for pre-open dates, off-playa only) */}
      {!isOnPlaya && isPreOpen && (
        <Box
          sx={{
            backgroundColor: theme.palette.action.hover,
            borderLeft: `3px solid ${theme.palette.primary.main}`,
            borderRadius: 1,
            mb: 2,
            p: 2,
          }}
        >
          <Typography sx={{ mb: 1 }} variant="subtitle2">
            Early Entry
          </Typography>
          <Typography color="text.secondary" sx={{ mb: 1 }} variant="body2">
            The arrival date you selected is prior to the gate opening at the
            event. Do you already have a pass for early entry through a
            different department, or would you like Census to provide this?
          </Typography>
          <Select
            aria-label="Early entry source"
            onChange={(e) => handleOtherSapToggle(e.target.value === "other")}
            size="small"
            sx={{ minWidth: { xs: "100%", sm: 300 } }}
            value={hasOtherSap ? "other" : "census"}
          >
            <MenuItem value="census">
              I would like Census to provide early entry
            </MenuItem>
            <MenuItem value="other">
              I already have early entry through another department
            </MenuItem>
          </Select>
        </Box>
      )}

      {/* camping location */}
      <Box>
        <Typography sx={{ mb: 0.5 }} variant="subtitle2">
          Tell us about where you will be camping
        </Typography>
        <TextField
          defaultValue={volunteer.location}
          fullWidth
          multiline
          onBlur={(e) => handleLocationChange(e.target.value)}
          placeholder="e.g., Counter Culture Camp at 7:30 & G"
          rows={2}
          size="small"
        />
        <Typography color="text.secondary" variant="caption">
          How to find you on playa and any other relevant info
        </Typography>
      </Box>
    </Box>
  );
  // your own plans, read-only (#815: view first, edit in My profile)
  const plans = [
    ...(isOnPlaya
      ? []
      : [
          [
            "Arrival date",
            arrivalDate
              ? new Date(arrivalDate.date).toLocaleDateString("en-US", {
                  weekday: "long",
                  month: "short",
                  day: "numeric",
                  timeZone: "UTC",
                })
              : "Not set",
          ],
        ]),
    ...(!isOnPlaya && isPreOpen
      ? [["Early entry", hasOtherSap ? "Another department" : "Census"]]
      : []),
    ["Camping location", volunteer.location?.trim() || "Not set"],
  ];
  const plansSummary = (
    <Box sx={{ mb: 2 }}>
      {!isOnPlaya && arrivalAutoSet && (
        <Alert severity="info" sx={{ mb: 1 }}>
          We set your arrival to the day before your first shift. Change it if
          you&rsquo;re arriving earlier.
        </Alert>
      )}
      <Stack direction="row" flexWrap="wrap" spacing={3} useFlexGap>
        {plans.map(([label, value]) => (
          <Box key={label}>
            <Typography color="text.secondary" variant="body2">
              {label}
            </Typography>
            <Typography>{value}</Typography>
          </Box>
        ))}
      </Stack>
    </Box>
  );
  const hasLocation = (volunteer.location ?? "").trim().length > 0;
  const plansDone = isOnPlaya
    ? hasLocation
    : arrivalDate !== null && hasLocation;
  checklistItems.push({
    id: "plans",
    label: "Tell us your plans for this year\u2019s event",
    done: plansDone,
    content: (
      <Box>
        <Typography color="text.secondary" sx={{ mb: 2 }}>
          {isOnPlaya
            ? "Tell us where you\u2019ll be camping."
            : "As a Census volunteer, you may be eligible for early entry to the event. Tell us your arrival date, early-entry needs, and where you\u2019ll be camping."}
        </Typography>
        {/* nothing editable on your own Home (#815, Chipper 2026-10-30);
            an admin helping someone keeps the fields here */}
        {isSelfView ? (
          <>
            {plansSummary}
            <Button
              onClick={() => {
                window.location.hash = "profile-edit";
              }}
              startIcon={<EditIcon />}
              type="button"
              variant={plansDone ? "outlined" : "contained"}
            >
              {plansDone ? "Change my plans" : "Add my plans"}
            </Button>
          </>
        ) : (
          onPlayaFields
        )}
      </Box>
    ),
  });

  // Behavioral Standards
  checklistItems.push({
    id: "behavioral-standards",
    label: "Review and sign the Behavioral Standards Agreement",
    done: behavioralStandardsSigned,
    content: (
      <Box>
        <Typography sx={{ mb: 1 }}>
          All volunteers must review and agree to the Census Behavioral
          Standards before participating.
        </Typography>
        <Link
          href={`/roles/behavioral-standards/${shiftboardId}`}
          style={{
            color: theme.palette.primary.main,
            fontWeight: 500,
            textDecoration: "underline",
          }}
        >
          Review and sign the Behavioral Standards Agreement
        </Link>
      </Box>
    ),
  });

  // Yearly forms (#844): every open form (VIS for everyone from mid-January)
  for (const f of openForms ?? []) {
    checklistItems.push({
      id: `form-${f.formId}`,
      label: f.title,
      done: Boolean(f.submittedAt),
      content: (
        <Box>
          <Typography sx={{ mb: 1 }}>
            {f.submittedAt
              ? `Thanks for filling this in. You can change your answers${f.closesAt ? ` until ${f.closesAt.slice(0, 10)}` : ""}.`
              : "Please fill in this year\u2019s form."}
          </Typography>
          <Link
            href={`/forms/${f.formId}`}
            style={{
              color: theme.palette.primary.main,
              fontWeight: 500,
              textDecoration: "underline",
            }}
          >
            {f.submittedAt
              ? "See or change your answers"
              : `Fill in ${f.title}`}
          </Link>
        </Box>
      ),
    });
  }

  // Burner Profile — the step is "visit profiles.burningman.org", which is
  // dead without internet on the offline on-playa tablets. OfflineLink lets
  // the volunteer email themselves the link to do it from home instead of
  // hiding the step (#643, folds in #630; was #628 hide-behavior).
  checklistItems.push({
    id: "burner-profile",
    label: "Review and update your Burner Profile",
    done: burnerProfileUpdated,
    content: (
      <Box>
        <Typography sx={{ mb: 1 }}>
          Please visit your{" "}
          <OfflineLink
            href="https://profiles.burningman.org/my-profile"
            label="Burner Profile"
          />
          . Once logged in, click <strong>SETTINGS</strong> in the top right,
          then <strong>My Profile</strong> to edit your information. Update any
          fields that have changed since last year, then check the box below to
          confirm.
        </Typography>
        <FormControlLabel
          control={
            <Checkbox
              checked={burnerProfileUpdated}
              onChange={(e) => handleProfileUpdatedToggle(e.target.checked)}
            />
          }
          label="I have reviewed and updated my Burner Profile"
        />
      </Box>
    ),
  });

  // Passcode — tablets on-playa sign in with it; done once one is set (the info
  // API exposes only the boolean, never the passcode).
  checklistItems.push({
    id: "passcode",
    label: "Record your passcode for on-playa access",
    done: hasPasscode,
    content: (
      <Box>
        <Typography sx={{ mb: 1 }}>
          You sign in on tablets on-playa with a passcode. Set one and write it
          down. Don&apos;t use a passcode you use anywhere else.
        </Typography>
        <Button
          onClick={() => {
            window.location.hash = "profile";
          }}
          startIcon={<LockResetIcon />}
          type="button"
          variant="contained"
        >
          {hasPasscode ? "Update passcode" : "Set passcode"}
        </Button>
      </Box>
    ),
  });

  // SAP Requirements (only for pre-open, non-staff, non-other-SAP)
  if (isPreOpen && !isStaff && !hasOtherSap) {
    const allDaysFulfilled = sapStatus.requiredDays.every((d) => d.fulfilled);
    const sapDone = sapStatus.cspFulfilled && allDaysFulfilled;
    checklistItems.push({
      id: "sap-requirements",
      label:
        "Sign up for pre-event shifts to earn a Census SAP for early entry",
      done: sapDone,
      content: (
        <Box>
          <Typography sx={{ mb: 2 }}>
            Earn a Census SAP for early entry to the event. Volunteers must sign
            up for shifts worth at least 12 Census Shift Points (CSP). You will
            also need one Census shift per day beginning the day after your
            planned arrival.
          </Typography>
          {sapDownloadButton && (
            <Stack alignItems="flex-start" spacing={1} sx={{ mb: 2 }}>
              <Typography>
                Your SAP is ready. Please print it before you come to playa.
              </Typography>
              {sapDownloadButton}
            </Stack>
          )}
          <Stack spacing={0.5}>
            <Stack alignItems="center" direction="row" spacing={1}>
              {sapStatus.cspFulfilled ? (
                <CheckBoxIcon color="success" fontSize="small" />
              ) : (
                <CheckBoxOutlineBlankIcon
                  sx={{ color: theme.palette.secondary.main }}
                  fontSize="small"
                />
              )}
              <Typography variant="body2">
                Sign up for at least 12 Census Shift Points
              </Typography>
              <Typography color="text.secondary" variant="body2">
                {sapStatus.totalCsp} / 12 CSP
              </Typography>
            </Stack>
            {sapStatus.requiredDays.map((day) => (
              <Stack
                alignItems="center"
                direction="row"
                key={day.label}
                spacing={1}
              >
                {day.fulfilled ? (
                  <CheckBoxIcon color="success" fontSize="small" />
                ) : (
                  <CheckBoxOutlineBlankIcon
                    sx={{ color: theme.palette.secondary.main }}
                    fontSize="small"
                  />
                )}
                <Typography variant="body2">Shift on {day.label}</Typography>
                <Typography color="text.secondary" variant="body2">
                  {day.fulfilled ? "Fulfilled" : "Still needed"}
                </Typography>
              </Stack>
            ))}
          </Stack>
        </Box>
      ),
    });
  }

  // Staff are exempt from CSP tracking \u2014 same copy is reused below for
  // role-threshold (camp / ticket) items so a Staff volunteer never sees a
  // CSP gauge anywhere in the checklist (per Mew 2026-05-25).
  const staffNoCspCopy = (
    <Typography>
      As Census Staff we know you will work your butt off, so we don&rsquo;t
      track CSP.
    </Typography>
  );

  // Staff bypass
  if (isStaff) {
    checklistItems.push({
      id: "staff",
      label: "Staff \u2014 Early entry confirmed",
      done: true,
      content: staffNoCspCopy,
    });
  }

  // Census Lab campers are expected to take a Census Lab Steward shift (#429).
  // It is part of the "Camping with Census Lab" item below, so camping isn't
  // met until the shift is signed up for (#612). ("Camp Steward" is the
  // front-facing wording per Chipper; the underlying position is Census Lab
  // Steward.)
  const hasLabStewardShift = shifts.some(
    (shiftItem) => shiftItem.position === "Census Lab Steward"
  );
  const stewardContent = (
    <Box sx={{ mt: 2 }}>
      <Typography sx={{ mb: 1 }}>
        As a Census Lab camper, please sign up for one or two{" "}
        <strong>Census Lab Steward</strong> shifts (your Camp Steward shifts) to
        help keep the Lab running during the event.
      </Typography>
      <Link
        href="/shifts"
        style={{
          color: theme.palette.primary.main,
          fontWeight: 500,
          textDecoration: "underline",
        }}
      >
        Browse and sign up for shifts
      </Link>
    </Box>
  );

  // Role-based thresholds (Counter Culture, Census Lab, Census Ticket).
  // Staff short-circuit: the CSP gauge is replaced by the no-CSP copy,
  // regardless of actual currentCsp/requiredCsp.
  for (const rt of roleThresholds) {
    const displayRole = ROLE_DISPLAY_NAMES[rt.role] ?? rt.role;
    const withSteward = rt.role === "CensusLabCamp";
    const pct = Math.min(
      100,
      Math.round((rt.currentCsp / rt.requiredCsp) * 100)
    );
    checklistItems.push({
      id: `role-${rt.role}`,
      label: `Meet shift requirements for ${displayRole}`,
      done: (isStaff || rt.fulfilled) && (!withSteward || hasLabStewardShift),
      content: (
        <Box>
          {isStaff ? (
            staffNoCspCopy
          ) : (
            <>
              <Typography sx={{ mb: 1 }}>
                Sign up for shifts worth at least {rt.requiredCsp} CSP.
              </Typography>
              <Stack alignItems="center" direction="row" spacing={2}>
                <LinearProgress
                  sx={{ flexGrow: 1, height: 8, borderRadius: 4 }}
                  value={pct}
                  variant="determinate"
                />
                <Typography variant="body2">
                  {rt.fulfilled
                    ? "Requirement fulfilled"
                    : `${rt.currentCsp} / ${rt.requiredCsp} CSP`}
                </Typography>
              </Stack>
            </>
          )}
          {withSteward && stewardContent}
        </Box>
      ),
    });
  }

  // Fallback: a Lab camper with no CSP threshold row has no item above to
  // carry the steward requirement, so keep it as its own item.
  if (
    roles.includes("CensusLabCamp") &&
    !roleThresholds.some((rt) => rt.role === "CensusLabCamp")
  ) {
    checklistItems.push({
      id: "camp-steward-shift",
      label: "Sign up for one or two Camp Steward shifts",
      done: hasLabStewardShift,
      content: stewardContent,
    });
  }

  // Training (moved to the bottom per Chipper 2026-07-01 — it was
  // showing prominently and often empty for new volunteers before
  // they had signed up for any shifts).
  if (trainings.length > 0) {
    const allTrainingDone = trainings.every((t) => t.completed);
    checklistItems.push({
      id: "training",
      label: "Complete required training courses",
      done: allTrainingDone,
      content: (
        <Box>
          <Typography sx={{ mb: 1 }}>
            {isOnPlaya
              ? "Complete each required training course below. Click a course name to open it."
              : "Complete each required training course in the Census Community on Hive. Click a course name below to open it."}
          </Typography>
          {trainings.map((t) => (
            <Stack
              alignItems="center"
              direction="row"
              key={t.trainingId}
              spacing={1}
              sx={{ py: 0.5 }}
            >
              {t.completed ? (
                <CheckBoxIcon color="success" fontSize="small" />
              ) : (
                <CheckBoxOutlineBlankIcon
                  sx={{ color: theme.palette.secondary.main }}
                  fontSize="small"
                />
              )}
              {(() => {
                // On-playa the Hive URL can't load, so point at the bundled
                // copy of the course instead. Off-playa nothing changes.
                const href = trainingMaterialHref(
                  t.code,
                  t.url || null,
                  isOnPlaya
                );
                if (!href) {
                  return (
                    <Typography variant="body2">{t.trainingName}</Typography>
                  );
                }
                const isLocal = href.startsWith("/");
                return (
                  <Typography
                    component={isLocal ? Link : "a"}
                    href={href}
                    variant="body2"
                    {...(isLocal
                      ? {}
                      : { rel: "noopener noreferrer", target: "_blank" })}
                    sx={{
                      color: theme.palette.secondary.main,
                      fontWeight: 500,
                      textDecoration: "underline",
                    }}
                  >
                    {t.trainingName}
                  </Typography>
                );
              })()}
              <Typography color="text.secondary" variant="body2">
                {t.completed ? "Completed" : "Not yet completed"}
              </Typography>
            </Stack>
          ))}
        </Box>
      ),
    });
  }

  // Two-minute refresher: appears weeks after a course and again before the
  // event, and checks off when done. Recorded only.
  if (refresher?.questions?.length || refresher?.doneOn) {
    checklistItems.push({
      id: "refresher",
      label: "Two-minute training refresher",
      done: !refresher.questions.length,
      content: (
        <Refresher data={refresher} onDone={() => mutateRefresher()} />
      ),
    });
  }

  // Welcome course (#483): learn about Census on the Burning Man Hive.
  // The welcome course is now a real training (WELCM). Completing it — either
  // via the "already familiar" link below or by clicking through from the end
  // of the Hive course — routes through the shared training-confirmation
  // facility (/training/confirmation/WELCM), which assigns the welcome role.
  checklistItems.push({
    id: "welcome",
    label:
      "Learn more about Black Rock City Census by reviewing the Census community on Burning Man Hive",
    done: welcomeComplete,
    content: (
      <Box>
        <Typography sx={{ mb: 1 }}>
          Get to know Census and what your volunteering makes possible.
        </Typography>
        <Typography sx={{ mb: 1 }}>
          {isOnPlaya ? (
            <Link href="/training/welcome">
              Review the Census Welcome and Overview course
            </Link>
          ) : (
            <a
              href={WELCOME_HIVE_URL}
              rel="noopener noreferrer"
              target="_blank"
            >
              Review the Census community on Hive
            </a>
          )}
        </Typography>
        {!welcomeComplete && (
          <Link
            href="/training/confirmation/WELCM"
            style={{
              color: theme.palette.primary.main,
              fontWeight: 500,
              textDecoration: "underline",
            }}
          >
            I am already familiar with this information. Mark this item as
            complete.
          </Link>
        )}
      </Box>
    ),
  });

  // Permanent CTA (per Chipper 2026-07-01): always present, always the FIRST
  // item — a standing prompt to view/add shifts no matter the volunteer's
  // role or dates. Checks off once they've signed up for 6+ CSP (per Mew
  // 2026-08-21). unshift() so it leads the list.
  // Your shifts, as their own item (Chipper 2026-11-27): never checks off,
  // since you come back to them for other reasons (calendar export, etc.).
  checklistItems.unshift({
    id: "view-my-shifts",
    label: "View my current shifts",
    done: false,
    content: <VolunteerShifts shiftboardId={shiftboardId} />,
  });

  checklistItems.unshift({
    id: "view-add-census-shifts",
    label: "View/Add Census shifts",
    done: sapStatus.totalCsp >= 6,
    content: (
      <Box>
        <Typography sx={{ mb: 1 }}>
          Browse open Census shifts and sign up any time — you can always add
          more or adjust your schedule.
        </Typography>
        <Link
          href="/shifts"
          style={{
            color: theme.palette.primary.main,
            fontWeight: 500,
            textDecoration: "underline",
          }}
        >
          Browse and sign up for shifts
        </Link>
      </Box>
    ),
  });

  // Welcome leads the checklist — learn about Census first, then pick shifts
  // (Chipper 2026-07-09). Pull it ahead of the view/add-shifts item (which was
  // just unshifted to index 0).
  const welcomeIdx = checklistItems.findIndex((i) => i.id === "welcome");
  if (welcomeIdx > 0) {
    const [welcomeItem] = checklistItems.splice(welcomeIdx, 1);
    checklistItems.unshift(welcomeItem);
  }

  // Connect Discord (optional): Discord's own sign-in proves the account is
  // theirs, then pumpkin and other Census Discord helpers can recognize them.
  // Self connects; self or admin can disconnect. Hidden on playa, where
  // Discord's sign-in has no internet.
  if (!isOnPlaya && accountData) {
    const isDiscordLinked = Boolean(accountData.isDiscordLinked);
    checklistItems.push({
      id: "discord",
      label: isDiscordLinked
        ? "Discord \u2014 Connected"
        : "Connect your Discord account (optional)",
      done: isDiscordLinked,
      content: isDiscordLinked ? (
        <Box>
          <Typography sx={{ mb: 1 }}>
            Your Discord account is connected.
          </Typography>
          <Button
            onClick={handleDiscordDisconnect}
            startIcon={<LinkOffIcon />}
            type="button"
            variant="outlined"
          >
            Disconnect Discord
          </Button>
        </Box>
      ) : (
        <Box>
          <Typography sx={{ mb: 1 }}>
            Already on the Census Discord? Connect your account so Census can
            recognize you there.
          </Typography>
          {isSelfView && (
            <Button
              href="/api/auth/discord"
              startIcon={<LinkIcon />}
              variant="contained"
            >
              Connect Discord
            </Button>
          )}
        </Box>
      ),
    });
  }

  // #469 / #850: items the content calendar holds back until release
  const shownItems = checklistItems.filter(
    (item) => !hiddenItems?.includes(item.id)
  );
  const incompleteItems = shownItems.filter((item) => !item.done);
  const completedItems = shownItems.filter((item) => item.done);

  // show CSP bar when relevant
  // Staff are CSP-exempt across the whole checklist (per Mew 2026-05-25),
  // so the global gauge should not appear at all for them — even if they
  // happen to have a role threshold attached.
  const showCspBar =
    !isStaff && ((isPreOpen && !hasOtherSap) || roleThresholds.length > 0);

  // render
  // ------------------------------------------------------------
  const welcomeCard = (
    <>
      {/* welcome header */}
      <Card sx={{ mb: 3 }}>
        <CardContent>
          <Typography component="h2" sx={{ mb: 1 }} variant="h5">
            {section === "profile"
              ? "My profile"
              : isSelfView
                ? `Welcome, ${volunteer.playaName}!`
                : volunteer.playaName}
          </Typography>
          {/* someone else's page doesn't talk to "you" (#815, UX-48) */}
          {section !== "profile" && isSelfView && (
            <Typography color="text.secondary" sx={{ mb: 2 }}>
              Complete the checklist items below to get ready for the event.
            </Typography>
          )}

          <Stack direction="row" flexWrap="wrap" spacing={3} useFlexGap>
            <Box>
              <Typography color="text.secondary" variant="body2">
                Playa Name
              </Typography>
              <Typography>{volunteer.playaName || "\u2014"}</Typography>
            </Box>
            <Box>
              <Typography color="text.secondary" variant="body2">
                Default World Name
              </Typography>
              <Typography>{volunteer.worldName || "\u2014"}</Typography>
            </Box>
            <Box>
              <Typography color="text.secondary" variant="body2">
                Email
              </Typography>
              <Typography>{volunteer.email || "\u2014"}</Typography>
            </Box>
          </Stack>
          {/* Burner Profile link — dead offline on playa, so OfflineLink
                offers to email it instead of hiding it (#643, #630; was #628
                hide-behavior). */}
          {isSelfView && (
            <Typography color="text.secondary" sx={{ mt: 1 }} variant="body2">
              Need to update your info?{" "}
              {/* Supporting subtext, not a primary action (Chipper 2026-07-02):
                    the "update your Burner Profile" step lives in the
                    checklist below. Underlined so it reads as a link (Chipper
                    2026-11-30). */}
              <OfflineLink
                href="https://profiles.burningman.org/my-profile"
                label="Visit your Burner Profile"
                style={{
                  color: "inherit",
                  textDecoration: "underline",
                  fontStyle: "italic",
                }}
              />
              .
            </Typography>
          )}
        </CardContent>
      </Card>
    </>
  );
  const securitySection = (
    <>
      {/* security — available to all users */}
      <Box component="section" sx={{ mt: 3 }}>
        <Typography component="h2" variant="h4" sx={{ mb: 2 }}>
          Security
        </Typography>
        <Card>
          <CardContent>
            <Grid container alignItems="center">
              <Grid size={4}>
                <Typography component="h3" variant="h6">
                  Passcode
                </Typography>
                <Typography color="text.secondary" variant="body2">
                  This passcode is for signing in on tablets on-playa only.
                </Typography>
              </Grid>
              <Grid size={8}>
                <Stack direction="row" justifyContent="flex-end" spacing={1}>
                  {/* Reveal is self-only — admins can reset (below) but not
                        see existing values. */}
                  {isSelfView && <PasscodeReveal shiftboardId={shiftboardId} />}
                  <Button
                    onClick={() => setIsPasscodeDialogOpen(true)}
                    startIcon={<LockResetIcon />}
                    type="button"
                    variant="contained"
                  >
                    Update passcode
                  </Button>
                </Stack>
              </Grid>
            </Grid>
          </CardContent>
        </Card>
      </Box>
    </>
  );
  const settingsSection = (
    <>
      {/* settings — available to all users (email-footer #settings anchor) */}
      <Box component="section" id="settings" sx={{ mt: 3 }}>
        <Typography component="h2" variant="h4" sx={{ mb: 2 }}>
          Settings
        </Typography>
        <Card>
          <CardContent>
            <FormControlLabel
              control={
                <Checkbox
                  checked={!emailUnsubscribed}
                  onChange={(e) =>
                    handleEmailUnsubscribedToggle(!e.target.checked)
                  }
                />
              }
              label={
                <Box>
                  <Typography component="span" variant="body1">
                    Receive emails from Census
                  </Typography>
                  <Typography
                    color="text.secondary"
                    component="div"
                    variant="body2"
                  >
                    Uncheck to stop receiving automated emails (shift
                    assignments, cancellations, calendar invites). You can
                    re-subscribe here at any time.
                  </Typography>
                </Box>
              }
              sx={{ alignItems: "flex-start", m: 0 }}
            />
          </CardContent>
        </Card>
      </Box>
    </>
  );
  const passcodeDialog = (
    <>
      {/* passcode update dialog */}
      <PasscodeDialogUpdate
        handleDialogClose={() => setIsPasscodeDialogOpen(false)}
        isDialogOpen={isPasscodeDialogOpen}
        playaName={volunteer.playaName}
        shiftboardId={shiftboardId}
        worldName={volunteer.worldName}
      />
    </>
  );

  const plansSection = (
    <Box
      component="section"
      ref={editPlans ? scrollHere : undefined}
      sx={{ mt: 3 }}
    >
      <Typography component="h2" variant="h4" sx={{ mb: 2 }}>
        My plans for this year
      </Typography>
      <Card>
        <CardContent>
          {isEditingPlans ? (
            <>
              {onPlayaFields}
              {/* the fields save as they change; this takes you back */}
              <Button
                onClick={onClose}
                sx={{ mt: 2 }}
                type="button"
                variant="contained"
              >
                Save
              </Button>
            </>
          ) : (
            <>
              {plansSummary}
              <Button
                onClick={() => setIsEditingPlans(true)}
                startIcon={<EditIcon />}
                type="button"
                variant="outlined"
              >
                Edit
              </Button>
            </>
          )}
        </CardContent>
      </Card>
    </Box>
  );

  // Pop-up versions opened from the avatar menu (Header).
  if (section === "profile") {
    return (
      <>
        {welcomeCard}
        {plansSection}
        {securitySection}
        {passcodeDialog}
      </>
    );
  }
  if (section === "settings") {
    return settingsSection;
  }

  // Admin viewing someone else's page: hard-to-miss colored top border plus a
  // banner, so edits don't land on the wrong account (#331). Deliberately no
  // link back to the admin's own account (tablet handoff to non-admins).
  const isAdminViewingOther = isAdmin && !isSelfView;
  return (
    <Box
      sx={
        isAdminViewingOther
          ? { borderTop: `8px solid ${theme.palette.warning.main}` }
          : undefined
      }
    >
      {/* stays on screen while scrolling, so you always know whose page this
          is (#815) */}
      {isAdminViewingOther && (
        <Box
          // right under the app bar, which is shorter on phones
          sx={{ position: "sticky", top: { xs: 56, sm: 64 }, zIndex: "appBar" }}
        >
          <Alert
            severity="warning"
            sx={{ border: 1, borderColor: "warning.main", borderRadius: 0 }}
          >
            Viewing{" "}
            <strong>
              {volunteer.playaName}
              {volunteer.worldName ? ` "${volunteer.worldName}"` : ""}
            </strong>
            &rsquo;s profile (admin view). Changes you make here affect their
            account, not yours.{" "}
            <Link href="/volunteers" style={{ textDecoration: "underline" }}>
              &larr; Back to Volunteers list
            </Link>
          </Alert>
        </Box>
      )}
      {/* hero — reuse the account-page banner since the info page is now
          the canonical volunteer page (per @mbhewitt 2026-05-23). The
          previous `banner-volunteers.jpg` reference didn't resolve to a
          file in public/banners. */}
      <Hero
        imageStyles={{
          backgroundImage: "url(/banners/man-at-night.jpg)",
          backgroundSize: "cover",
        }}
        help={isSelfView ? helpChecklistPage : undefined}
        text={
          isSelfView
            ? "Census Volunteer Checklist"
            : `${volunteer.playaName}\u2019s profile`
        }
      />
      <Container maxWidth="lg">
        {/* your own page is Home (#814), so it carries Home's banner */}
        {isSelfView && (
          <Alert severity="info" sx={{ mb: 3 }}>
            2027 Black Rock City Census volunteer shifts will be released in
            June.
          </Alert>
        )}
        {/* Header (breadcrumbs + welcome + on-playa/SAP) spans full width.
            The two-column split with the "get more involved" sidebar
            begins lower, at the checklist, so the sidebar aligns with the
            checklist row rather than the page header. */}
        {/* breadcrumbs */}
        {!isSelfView && (
          <Box sx={{ mb: 3 }}>
            <BreadcrumbsNav>
              {/* Volunteers list is admin-only — don't show the link to
                non-admins (they'd hit "no permission"). MUI Breadcrumbs
                drops the falsy child, so no stray separator. */}
              {isAdmin && <Link href="/volunteers">Volunteers</Link>}
              <Typography>{volunteer.playaName}</Typography>
            </BreadcrumbsNav>
          </Box>
        )}

        {/* your own Home is just the checklist (Chipper); profile is a pop-up */}
        {!isSelfView && welcomeCard}

        {/* main content (checklist and everything below) shares a row with
            the get-involved sidebar, so the sidebar starts at the checklist */}
        <Grid container spacing={3}>
          <Grid size={{ xs: 12, md: 8 }}>
            {/* checklist */}
            <Card sx={{ mb: 3 }}>
              <CardContent>
                <Typography component="h2" sx={{ mb: 1 }} variant="h5">
                  Census Volunteer Pre-playa Checklist
                </Typography>

                {/* color/status legend */}
                <Stack
                  direction="row"
                  spacing={3}
                  sx={{
                    mb: 2,
                    py: 1,
                    px: 2,
                    bgcolor: "rgba(0,0,0,0.02)",
                    borderRadius: 1,
                    fontSize: "0.875rem",
                    color: "text.secondary",
                  }}
                >
                  <Stack alignItems="center" direction="row" spacing={0.5}>
                    <CheckBoxOutlineBlankIcon
                      sx={{ color: theme.palette.secondary.main }}
                      fontSize="small"
                    />
                    <Typography variant="caption">Action needed</Typography>
                  </Stack>
                  <Stack alignItems="center" direction="row" spacing={0.5}>
                    <CheckBoxIcon color="success" fontSize="small" />
                    <Typography variant="caption">Completed</Typography>
                  </Stack>
                </Stack>

                {/* CSP bar */}
                {showCspBar && (
                  <Alert severity="info" sx={{ mb: 2 }}>
                    {isSelfView ? "Your current total" : "Current total"}:{" "}
                    <strong>{sapStatus.totalCsp}</strong>{" "}
                    Census Shift Points (CSP) scheduled
                  </Alert>
                )}

                {/* SAP status — its own box, only once earned or assigned, never
                buried in the completed-items accordion (per Mew 2026-07-27). */}
                {sapStatus.earnedSapDate && (
                  <Alert severity="success" sx={{ mb: 2 }}>
                    {sapStatus.sapFile ? (
                      <Stack spacing={1} alignItems="flex-start">
                        <span>
                          {isSelfView ? "Your" : "The"}{" "}
                          <strong>Setup Access Pass (SAP)</strong> for{" "}
                          <strong>{sapDateLabel}</strong> is ready.
                          {isSelfView &&
                            " Please print it before you come to playa."}
                        </span>
                        {sapDownloadButton}
                      </Stack>
                    ) : (
                      <span>
                        {isSelfView ? "You have" : "They have"}{" "}
                        <strong>earned a SAP</strong> for{" "}
                        <strong>{sapDateLabel}</strong>.
                      </span>
                    )}
                  </Alert>
                )}

                {/* incomplete items */}
                {incompleteItems.length === 0 ? (
                  <Alert severity="success" sx={{ mb: 2 }}>
                    All items complete!
                  </Alert>
                ) : (
                  incompleteItems.map((item) => (
                    <Accordion
                      key={item.id}
                      defaultExpanded
                      sx={{
                        "&:before": { display: "none" },
                        boxShadow: "none",
                        border: `1px solid ${theme.palette.divider}`,
                        mb: 1,
                      }}
                    >
                      <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                        <Stack alignItems="center" direction="row" spacing={1}>
                          <CheckBoxOutlineBlankIcon
                            sx={{ color: theme.palette.secondary.main }}
                            fontSize="small"
                          />
                          <Typography>{item.label}</Typography>
                        </Stack>
                      </AccordionSummary>
                      <AccordionDetails>{item.content}</AccordionDetails>
                    </Accordion>
                  ))
                )}

                {/* completed items toggle */}
                {completedItems.length > 0 && (
                  <Box sx={{ mt: 1 }}>
                    <Accordion
                      onChange={() => setShowCompleted(!showCompleted)}
                      expanded={showCompleted}
                      sx={{
                        "&:before": { display: "none" },
                        boxShadow: "none",
                        border: `1px solid ${theme.palette.divider}`,
                        mb: 1,
                      }}
                    >
                      <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                        <Stack alignItems="center" direction="row" spacing={1}>
                          <CheckBoxIcon color="success" fontSize="small" />
                          <Typography>
                            View {completedItems.length} completed item
                            {completedItems.length > 1 ? "s" : ""}
                          </Typography>
                        </Stack>
                      </AccordionSummary>
                      <AccordionDetails sx={{ p: 0 }}>
                        {completedItems.map((item) => (
                          <Accordion
                            key={item.id}
                            sx={{
                              "&:before": { display: "none" },
                              boxShadow: "none",
                              borderTop: `1px solid ${theme.palette.divider}`,
                            }}
                          >
                            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                              <Stack
                                alignItems="center"
                                direction="row"
                                spacing={1}
                              >
                                <CheckBoxIcon
                                  color="success"
                                  fontSize="small"
                                />
                                <Typography>{item.label}</Typography>
                              </Stack>
                            </AccordionSummary>
                            <AccordionDetails>{item.content}</AccordionDetails>
                          </Accordion>
                        ))}
                      </AccordionDetails>
                    </Accordion>
                  </Box>
                )}
              </CardContent>
            </Card>

            {/* yours are in the My profile / App settings pop-ups (Chipper);
                admins still reset passcodes and email settings here */}
            {!isSelfView && securitySection}
            {!isSelfView && settingsSection}

            {/* admin sections */}
            {isAdmin && accountData && (
              <Box component="section" sx={{ mt: 3 }}>
                <Typography component="h2" variant="h4" sx={{ mb: 2 }}>
                  Admin
                </Typography>

                {/* roles */}
                <Card sx={{ mb: 2 }}>
                  <CardContent>
                    <Typography component="h3" variant="h6" sx={{ mb: 2 }}>
                      Roles
                    </Typography>
                    {(() => {
                      const activeRoleIds = new Set(
                        accountData.roleList.map(
                          (r: IResVolunteerRoleItem) => r.id
                        )
                      );
                      const protectedRoleIds = new Set([
                        ROLE_ADMIN_ID,
                        ROLE_SUPER_ADMIN_ID,
                      ]);
                      const displayRoles = (allRolesData ?? []).filter(
                        (r: IResRoleRowItem) => r.display
                      );
                      const activeRoles = displayRoles.filter(
                        (r: IResRoleRowItem) => activeRoleIds.has(r.id)
                      );
                      const inactiveRoles = displayRoles.filter(
                        (r: IResRoleRowItem) => !activeRoleIds.has(r.id)
                      );

                      return (
                        <>
                          {/* active roles */}
                          <List disablePadding>
                            {activeRoles.map((r: IResRoleRowItem) => {
                              const isProtected = protectedRoleIds.has(r.id);
                              return (
                                <ListItem
                                  disablePadding
                                  key={r.id}
                                  sx={{
                                    cursor: isProtected ? "default" : "pointer",
                                    py: 0.5,
                                    "&:hover": isProtected
                                      ? {}
                                      : {
                                          backgroundColor:
                                            theme.palette.action.hover,
                                        },
                                  }}
                                  onClick={() => {
                                    if (!isProtected) {
                                      handleRoleToggle(r.id, r.name, true);
                                    }
                                  }}
                                >
                                  <ListItemIcon sx={{ minWidth: 36 }}>
                                    <VerifiedUserIcon color="secondary" />
                                  </ListItemIcon>
                                  <ListItemText>
                                    {ROLE_DISPLAY_NAMES[r.name] ?? r.name}
                                  </ListItemText>
                                  {isProtected && (
                                    <Typography
                                      color="text.secondary"
                                      variant="caption"
                                    >
                                      protected
                                    </Typography>
                                  )}
                                </ListItem>
                              );
                            })}
                          </List>

                          {/* inactive roles */}
                          {inactiveRoles.length > 0 && (
                            <List disablePadding sx={{ mt: 1 }}>
                              {inactiveRoles.map((r: IResRoleRowItem) => (
                                <ListItem
                                  disablePadding
                                  key={r.id}
                                  sx={{
                                    cursor: "pointer",
                                    py: 0.5,
                                    opacity: 0.5,
                                    "&:hover": {
                                      backgroundColor:
                                        theme.palette.action.hover,
                                      opacity: 1,
                                    },
                                  }}
                                  onClick={() =>
                                    handleRoleToggle(r.id, r.name, false)
                                  }
                                >
                                  <ListItemIcon sx={{ minWidth: 36 }}>
                                    <VerifiedUserIcon color="disabled" />
                                  </ListItemIcon>
                                  <ListItemText>
                                    <Typography color="text.secondary">
                                      {ROLE_DISPLAY_NAMES[r.name] ?? r.name}
                                    </Typography>
                                  </ListItemText>
                                </ListItem>
                              ))}
                            </List>
                          )}
                        </>
                      );
                    })()}
                  </CardContent>
                </Card>

                {/* notes */}
                <Card sx={{ mb: 2 }}>
                  <CardContent>
                    <Grid container>
                      <Grid size={4}>
                        <Typography component="h3" variant="h6">
                          Notes
                        </Typography>
                      </Grid>
                      <Grid size={8}>
                        <form
                          autoComplete="off"
                          onSubmit={handleSubmit(onNotesSubmit)}
                        >
                          <Controller
                            control={control}
                            name="notes"
                            render={({ field }) => (
                              <TextField
                                {...field}
                                fullWidth
                                multiline
                                variant="standard"
                              />
                            )}
                          />
                          <Stack direction="row" justifyContent="flex-end">
                            <Button
                              disabled={isAccountMutating}
                              startIcon={
                                isAccountMutating ? (
                                  <CircularProgress size="1rem" />
                                ) : (
                                  <RateReviewIcon />
                                )
                              }
                              sx={{ mt: 2 }}
                              type="submit"
                              variant="contained"
                            >
                              Update notes
                            </Button>
                          </Stack>
                        </form>
                      </Grid>
                    </Grid>
                  </CardContent>
                </Card>
              </Box>
            )}
          </Grid>
          {/* GetInvolved links are dead offline, but OfflineLink turns them
              into "email this to me" actions, so the sidebar now shows
              on-playa too (#643, #630). */}
          <Grid size={{ xs: 12, md: 4 }}>
            <LifetimeStats shiftboardId={shiftboardId} />
            <GetInvolved />
          </Grid>
        </Grid>
      </Container>

      {passcodeDialog}
    </Box>
  );
};
