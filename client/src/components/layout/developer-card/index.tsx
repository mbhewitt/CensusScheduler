import { Card, Chip, Stack } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import { useContext } from "react";

import { AccountType } from "@/components/layout/developer-card/AccountType";
import { DateTime } from "@/components/layout/developer-card/DateTime";
import { DEVELOPER_MODE_ON_PLAYA_PREVIEW } from "@/constants";
import { useOnPlayaPreview } from "@/hooks/useIsOnPlaya";
import { DeveloperModeContext } from "@/state/developer-mode/context";

export const DeveloperCard = () => {
  // context
  // ------------------------------------------------------------
  const {
    developerModeDispatch,
    developerModeState: {
      accountType: { isEnabled: isAccountTypeEnabled },
      dateTime: { isEnabled: isDateTimeEnabled },
    },
  } = useContext(DeveloperModeContext);

  // other hooks
  // ------------------------------------------------------------
  const theme = useTheme();
  const isPreview = useOnPlayaPreview();

  // render
  // ------------------------------------------------------------
  return (
    <Card
      sx={{
        bottom: theme.spacing(3),
        left: theme.spacing(3),
        minWidth: theme.spacing(25),
        p: 2,
        position: "fixed",
      }}
    >
      <Stack direction="column" spacing={2}>
        {isAccountTypeEnabled && <AccountType />}
        {isDateTimeEnabled && <DateTime />}
        {isPreview && (
          <Chip
            color="secondary"
            label="On-playa preview"
            onDelete={() =>
              developerModeDispatch({
                payload: { isEnabled: false },
                type: DEVELOPER_MODE_ON_PLAYA_PREVIEW,
              })
            }
          />
        )}
      </Stack>
    </Card>
  );
};
