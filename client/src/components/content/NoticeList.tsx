import { Alert, Stack } from "@mui/material";

import { EditableContent } from "@/components/content/EditableContent";
import { ContentHtml } from "@/components/general/FormattedText";

// #882: a shift's notices (op_content notice.<tag>). editable → SuperAdmins
// get Edit + History in place, like the help text.
export const NoticeList = ({
  editable = false,
  notices,
}: {
  editable?: boolean;
  // optional: older cached/mocked responses have none
  notices?: { html: string; tag: string }[];
}) =>
  notices?.length ? (
    <Stack spacing={1} sx={{ mb: 2 }}>
      {notices.map(({ html, tag }) => (
        <Alert
          data-notice={tag}
          icon={false}
          key={tag}
          severity="info"
          sx={{ "& .MuiAlert-message": { width: "100%" } }}
        >
          {editable ? (
            <EditableContent fallbackHtml={html} slug={`notice.${tag}`} />
          ) : (
            <ContentHtml html={html} />
          )}
        </Alert>
      ))}
    </Stack>
  ) : null;
