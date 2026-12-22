import {
  Login as LoginIcon,
  PersonAddAlt1 as PersonAddAlt1Icon,
  Visibility as VisibilityIcon,
  VisibilityOff as VisibilityOffIcon,
} from "@mui/icons-material";
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Card,
  CardActions,
  CardContent,
  CircularProgress,
  Container,
  IconButton,
  Link as MuiLink,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useSnackbar } from "notistack";
import { useContext, useEffect, useState } from "react";
import { Controller, SubmitHandler, useForm } from "react-hook-form";
import useSWR from "swr";
import useSWRMutation from "swr/mutation";

import { EditableContent } from "@/components/content/EditableContent";
import { ErrorPage } from "@/components/general/ErrorPage";
import { Loading } from "@/components/general/Loading";
import { SnackbarText } from "@/components/general/SnackbarText";
import type { IVolunteerOption } from "@/components/types";
import type { IReqSignIn } from "@/components/types/sign-in";
import type { IResVolunteerDefaultItem } from "@/components/types/volunteers";
import { SESSION_SIGN_IN } from "@/constants";
import { useDeviceProvisioned } from "@/hooks/useDeviceProvisioned";
import { SessionContext } from "@/state/session/context";
import { ensure } from "@/utils/ensure";
import { fetcherGet, fetcherTrigger } from "@/utils/fetcher";
import { isPwaStandalone } from "@/utils/isPwa";
import { resetFilterList } from "@/utils/resetFilterList";
import { safeReturnTo } from "@/utils/safeReturnTo";
import { signInError } from "@/utils/signInError";

interface IFormValues {
  volunteer: null | IVolunteerOption;
  passcode: string;
}

const defaultValues: IFormValues = {
  volunteer: null,
  passcode: "",
};
export const SignIn = () => {
  // context
  // ------------------------------------------------------------
  const { sessionDispatch } = useContext(SessionContext);

  // state
  // ------------------------------------------------------------
  const [isPasscodeVisible, setIsPasscodeVisible] = useState(false);

  // fetching, mutation, and revalidation
  // ------------------------------------------------------------
  const isProvisionedTablet = useDeviceProvisioned();
  // only a provisioned tablet shows the passcode form, so only it asks
  const {
    data,
    error,
  }: {
    data: IResVolunteerDefaultItem[];
    error: Error | undefined;
  } = useSWR(
    isProvisionedTablet ? "/api/volunteers/dropdown" : null,
    fetcherGet
  );
  const { isMutating, trigger } = useSWRMutation(
    "/api/sign-in",
    fetcherTrigger
  );

  // other hooks
  // ------------------------------------------------------------
  const {
    control,
    formState: { errors },
    handleSubmit,
  } = useForm({
    defaultValues,
    mode: "onBlur",
  });
  const { enqueueSnackbar } = useSnackbar();
  const router = useRouter();
  const searchParams = useSearchParams();
  const theme = useTheme();

  const oauthError = searchParams?.get("error");
  const failure = oauthError ? signInError(oauthError) : null;
  const isOAuthConfigured = process.env.NEXT_PUBLIC_OKTA_ENABLED === "true";
  const isPinEnabled = process.env.NEXT_PUBLIC_PIN_ENABLED !== "false";
  // Passcode is offered iff this browser is an authed tablet (has the trusted
  // device cookie) — decoupled from the NEXT_PUBLIC_PIN_ENABLED build flag (per
  // Mew 2026-08-21), so the off-playa origin still offers passcode to a
  // provisioned tablet while participants never see it. The server gate in
  // /api/sign-in enforces this regardless; this just hides the form.
  // On a provisioned tablet (passcode mode) we also HIDE Okta — a shared tablet
  // should only offer passcode, not OAuth (per Chipper + Mew 2026-08-25).
  const showPasscode = isProvisionedTablet === true;
  const showOkta = isOAuthConfigured && !showPasscode;

  // Forward returnTo through the Okta init so the callback can land the user
  // back where they started (e.g. /training/confirmation/[code] after clicking
  // a Hive course link). Without this the okta-init URL has no returnTo,
  // /api/auth/okta/callback falls back to /volunteers/{id}/info, and the
  // user loses their place in the training-confirmation flow.
  const returnToParam = searchParams?.get("returnTo");
  // Signed in from an installed PWA? Tell the Okta init so the callback issues a
  // long-lived session ("stay signed in until logout"). Detected client-side
  // after mount, so first render (SSR) is the non-PWA href.
  const [isPwa, setIsPwa] = useState(false);
  useEffect(() => setIsPwa(isPwaStandalone()), []);
  const oktaParams = new URLSearchParams();
  if (returnToParam) oktaParams.set("returnTo", returnToParam);
  if (isPwa) oktaParams.set("pwa", "1");
  const oktaQuery = oktaParams.toString();
  const oktaHref = oktaQuery ? `/api/auth/okta?${oktaQuery}` : "/api/auth/okta";

  // logic
  // ------------------------------------------------------------
  if (error) return <ErrorPage />;
  // Wait for the device check too, so we render the right auth options once
  // (no Okta button flashing in before it's hidden on a provisioned tablet).
  if (isProvisionedTablet === undefined || (showPasscode && !data)) {
    return <Loading />;
  }

  // form submission
  // ------------------------------------------------------------
  const onSubmit: SubmitHandler<IFormValues> = async (formValues) => {
    try {
      const body: IReqSignIn = {
        passcode: formValues.passcode,
        shiftboardId: ensure(formValues.volunteer?.shiftboardId),
      };

      // check database
      const dataVolunteerItem = await trigger({
        body,
        method: "POST",
      });

      // if response has 404 status code
      // then display error
      if (dataVolunteerItem.statusCode === 404) {
        enqueueSnackbar(
          <SnackbarText>
            <strong>Name / passcode combination is incorrect</strong>
          </SnackbarText>,
          {
            persist: true,
            variant: "error",
          }
        );

        // else load account page
      } else {
        sessionDispatch({
          payload: dataVolunteerItem,
          type: SESSION_SIGN_IN,
        });

        resetFilterList();

        enqueueSnackbar(
          <SnackbarText>
            <strong>
              {dataVolunteerItem.playaName} &quot;{dataVolunteerItem.worldName}
              &quot;
            </strong>{" "}
            has signed in
          </SnackbarText>,
          {
            variant: "success",
          }
        );

        // Land them somewhere useful: a returnTo if present (e.g. they came
        // from a training-confirmation link), otherwise their own account.
        // safeReturnTo rejects a returnTo pointing at ANOTHER volunteer's
        // page — on a shared tablet the pre-login page is often the previous
        // user's account (Miah landed on Lizard King's, 2026-09-03).
        router.push(safeReturnTo(returnToParam, dataVolunteerItem.shiftboardId));
      }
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
  return (
    <>
      <Container component="main" sx={{ py: 3 }}>
        {/* UX-22: say where this is and what signing in is for */}
        <Box
          sx={{
            maxWidth: theme.spacing(50),
            mx: "auto",
            textAlign: "center",
          }}
        >
          <Typography component="h1" variant="h4">
            Black Rock City Census
          </Typography>
          <EditableContent
            fallbackHtml="<p>Sign in to choose volunteer shifts, see your schedule and finish your volunteer checklist.</p>"
            slug="signin.intro"
          />
        </Box>
        <Card
          sx={{
            margin: "auto",
            maxWidth: theme.spacing(50),
          }}
        >
          {failure && (
            <Alert severity="error" sx={{ m: 2, mb: 0 }}>
              {failure.message}{" "}
              <MuiLink component={Link} href="/contact" underline="always">
                Contact us
              </MuiLink>{" "}
              if it keeps happening.
              {failure.code && (
                <Typography component="div" variant="caption">
                  Error code: {failure.code}
                </Typography>
              )}
            </Alert>
          )}
          {!isOAuthConfigured && !isPinEnabled && (
            <CardContent>
              <Alert severity="warning">
                Sign-in is not configured for this deployment. Please contact
                an administrator.
              </Alert>
            </CardContent>
          )}
          {showOkta && (
            <CardContent>
              <Button
                fullWidth
                href={oktaHref}
                size="large"
                startIcon={<LoginIcon />}
                variant="contained"
              >
                Sign in to Census
              </Button>
            </CardContent>
          )}
          {/* #816: a new volunteer joins through the same Burner Profile
              sign-in, but needs to be told so */}
          {showOkta && (
            <CardContent sx={{ borderTop: 1, borderColor: "divider" }}>
              <EditableContent
                fallbackHtml={`<h2>New here?</h2><ol><li>Census uses your Burner Profile, your account with Burning Man Project. If you don't have one, <a href="https://profiles.burningman.org/signup" target="_blank" rel="noopener noreferrer">create a Burner Profile</a> (opens a new tab).</li><li>Come back here and choose Join.</li><li>Your volunteer checklist then shows what to do next.</li></ol>`}
                slug="signin.new"
              />
              <Button
                fullWidth
                href={oktaHref}
                size="large"
                startIcon={<PersonAddAlt1Icon />}
                variant="outlined"
              >
                Join
              </Button>
              <Typography
                color="text.secondary"
                sx={{ mt: 1, textAlign: "center" }}
                variant="body2"
              >
                Creates your BRC (Black Rock City) Census account using your
                Burner Profile.
              </Typography>
            </CardContent>
          )}
          {showPasscode && (
          <form autoComplete="off" onSubmit={handleSubmit(onSubmit)}>
            <CardContent>
              <Stack spacing={2}>
                <Controller
                  control={control}
                  name="volunteer"
                  render={({ field }) => (
                    <Autocomplete
                      {...field}
                      fullWidth
                      isOptionEqualToValue={(option, value: IVolunteerOption) =>
                        option.shiftboardId === value.shiftboardId
                      }
                      onChange={(_event, value) => field.onChange(value)}
                      options={data.map(
                        ({ playaName, shiftboardId, worldName }) => ({
                          label: `${playaName} "${worldName}"`,
                          shiftboardId,
                        })
                      )}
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
                  }}
                />
                <Stack alignItems="center" direction="row">
                  <Controller
                    control={control}
                    name="passcode"
                    render={({ field }) => (
                      <TextField
                        {...field}
                        error={Boolean(errors.passcode)}
                        helperText={errors.passcode?.message}
                        fullWidth
                        label="Passcode"
                        required
                        type={isPasscodeVisible ? "text" : "password"}
                        variant="standard"
                      />
                    )}
                    rules={{
                      required: "Passcode is required",
                    }}
                  />
                  <IconButton
                    onClick={() => setIsPasscodeVisible((prev) => !prev)}
                  >
                    {isPasscodeVisible ? (
                      <VisibilityOffIcon color="secondary" />
                    ) : (
                      <VisibilityIcon color="secondary" />
                    )}
                  </IconButton>
                </Stack>
              </Stack>
            </CardContent>
            <CardActions
              sx={{
                justifyContent: "flex-end",
                pb: 2,
                pt: 0,
                pr: 2,
              }}
            >
              <Button
                disabled={isMutating}
                onClick={() => {
                  router.push("/volunteers/account/create");
                }}
                startIcon={<PersonAddAlt1Icon />}
                type="button"
                variant="outlined"
              >
                Create account
              </Button>
              <Button
                disabled={isMutating}
                startIcon={
                  isMutating ? <CircularProgress size="1rem" /> : <LoginIcon />
                }
                type="submit"
                variant="contained"
              >
                Sign in
              </Button>
            </CardActions>
          </form>
          )}
        </Card>
      </Container>
    </>
  );
};
