import EditIcon from "@mui/icons-material/Edit";
import { Alert, Box, Button, Typography } from "@mui/material";

import { EditableContent } from "@/components/content/EditableContent";
import { ContentHtml } from "@/components/general/FormattedText";
import type { IResHelpTopic } from "@/help/types";
import { useReadOnly } from "@/hooks/useReadOnly";

// The words of one topic, as the server sent them to this reader. While an
// editor is editing, each version gets its own Edit and History buttons.
export const HelpBlocks = ({
  isEditing,
  topic,
}: {
  isEditing?: boolean;
  topic: IResHelpTopic;
}) => (
  <>
    {topic.blocks.map((block) =>
      isEditing && block.builtInHtml !== undefined ? (
        <Box
          key={block.slug}
          sx={{ borderColor: "divider", borderTop: 1, mt: 1, pt: 1 }}
        >
          <Typography color="text.secondary" component="p" variant="caption">
            Version &quot;{block.slug.split(".").pop()}&quot;. Seen by:{" "}
            {block.seenBy}
          </Typography>
          <EditableContent
            fallbackHtml={block.builtInHtml}
            slug={block.slug}
          />
        </Box>
      ) : (
        <Box data-content-slug={block.slug} key={block.slug}>
          <ContentHtml html={block.html} />
        </Box>
      )
    )}
  </>
);

// The "Edit help" switch of a help window or page. Only editors are sent the
// built-in text, so only they see it; the server checks every save.
export const EditHelpButton = ({
  isEditing,
  onChange,
  topics,
}: {
  isEditing: boolean;
  onChange: (isEditing: boolean) => void;
  topics: IResHelpTopic[] | undefined;
}) => {
  const { readOnly } = useReadOnly();
  if (!topics?.some((t) => t.blocks.some((b) => b.builtInHtml !== undefined)))
    return null;
  return (
    <Box sx={{ mb: 2 }}>
      <Button
        onClick={() => onChange(!isEditing)}
        startIcon={<EditIcon />}
        variant="outlined"
      >
        {isEditing ? "Done editing" : "Edit help"}
      </Button>
      {isEditing && readOnly && (
        <Alert severity="info" sx={{ mt: 1 }}>
          This copy of the app is read-only, so help can&apos;t be changed here.
          During the event, edit it at CensusLab.
        </Alert>
      )}
    </Box>
  );
};
