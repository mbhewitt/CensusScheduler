import { RestartAlt as RestartAltIcon } from "@mui/icons-material";
import {
  Button,
  FormControlLabel,
  FormGroup,
  Grid,
  Switch,
  Typography,
} from "@mui/material";
import { useSnackbar } from "notistack";
import { useContext } from "react";

import { SnackbarText } from "@/components/general/SnackbarText";
import {
  ACCOUNT_TYPE_ADMIN,
  DEVELOPER_MODE_ACCOUNT_TYPE,
  DEVELOPER_MODE_DATE_TIME,
  DEVELOPER_MODE_DISABLE_IDLE,
  DEVELOPER_MODE_ON_PLAYA_PREVIEW,
  DEVELOPER_MODE_RESET,
  ROLE_SUPER_ADMIN_ID,
} from "@/constants";
import { DeveloperModeContext } from "@/state/developer-mode/context";
import { SessionContext } from "@/state/session/context";
import { formatDateTime } from "@/utils/formatDateTime";

export const DeveloperMode = () => {
  // context
  // ------------------------------------------------------------
  const {
    developerModeDispatch,
    developerModeState: {
      accountType: { isEnabled: isAccountTypeEnabled },
      dateTime: { isEnabled: isDateTimeEnabled },
      disableIdle: { isEnabled: isDisableIdleEnabled },
      onPlayaPreview,
    },
  } = useContext(DeveloperModeContext);
  const {
    sessionState: {
      user: { roleList },
    },
  } = useContext(SessionContext);
  // #645: super admins only, by real role
  const isSuperAdmin = roleList.some(({ id }) => id === ROLE_SUPER_ADMIN_ID);

  // other hooks
  // ------------------------------------------------------------
  const { enqueueSnackbar } = useSnackbar();

  // logic
  // ------------------------------------------------------------
  const onReset = () => {
    developerModeDispatch({
      type: DEVELOPER_MODE_RESET,
    });

    enqueueSnackbar(
      <SnackbarText>Developer mode settings have been reset</SnackbarText>,
      {
        variant: "success",
      }
    );
  };

  // render
  // ------------------------------------------------------------
  return (
    <Grid container>
      <Grid size={6}>
        <FormGroup>
          <FormControlLabel
            control={
              <Switch
                checked={isAccountTypeEnabled}
                color="secondary"
                onChange={(event) => {
                  if (event.target.checked) {
                    developerModeDispatch({
                      payload: {
                        isEnabled: true,
                        value: ACCOUNT_TYPE_ADMIN,
                      },
                      type: DEVELOPER_MODE_ACCOUNT_TYPE,
                    });
                  } else {
                    developerModeDispatch({
                      payload: {
                        isEnabled: false,
                        value: "",
                      },
                      type: DEVELOPER_MODE_ACCOUNT_TYPE,
                    });
                  }
                }}
              />
            }
            label="Mock account type"
          />
          <FormControlLabel
            control={
              <Switch
                checked={isDateTimeEnabled}
                color="secondary"
                onChange={(event) => {
                  developerModeDispatch({
                    payload: {
                      isEnabled: event.target.checked,
                      value: formatDateTime(),
                    },
                    type: DEVELOPER_MODE_DATE_TIME,
                  });
                }}
              />
            }
            label="Mock date and time"
          />
          <FormControlLabel
            control={
              <Switch
                checked={isDisableIdleEnabled}
                color="secondary"
                onChange={(event) => {
                  developerModeDispatch({
                    payload: {
                      isEnabled: event.target.checked,
                    },
                    type: DEVELOPER_MODE_DISABLE_IDLE,
                  });
                }}
              />
            }
            label="Disable idle logout"
          />
          {isSuperAdmin && (
            <FormControlLabel
              control={
                <Switch
                  checked={Boolean(onPlayaPreview?.isEnabled)}
                  color="secondary"
                  onChange={(event) => {
                    developerModeDispatch({
                      payload: { isEnabled: event.target.checked },
                      type: DEVELOPER_MODE_ON_PLAYA_PREVIEW,
                    });
                  }}
                />
              }
              label="On-playa preview"
            />
          )}
        </FormGroup>
      </Grid>
      {isSuperAdmin && (
        <Grid size={12}>
          <Typography color="text.secondary" variant="body2">
            On-playa preview shows the screens a lab tablet shows, in this
            browser tab only, until you turn it off, sign out or close the tab.
            It changes what you see, not what the server allows, and anything
            you save is real.
          </Typography>
        </Grid>
      )}
      <Grid
        container
        justifyContent="flex-end"
        size={12}
        sx={{
          mt: 2,
        }}
      >
        <Button
          onClick={onReset}
          startIcon={<RestartAltIcon />}
          type="button"
          variant="contained"
        >
          Reset settings
        </Button>
      </Grid>
    </Grid>
  );
};
