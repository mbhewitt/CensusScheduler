import {
  Box,
  Checkbox,
  FormControlLabel,
  FormGroup,
  Typography,
} from "@mui/material";
import { useState } from "react";

import { ContentHtml } from "@/components/general/FormattedText";
import { matches, tagsIn } from "@/help/audience";
import { tagWords } from "@/lib/help.logic";

export interface IPreviewVersion {
  html: string;
  slug: string;
  when?: string;
  who?: string;
}

// One topic as a reader would get it. Only the things this topic's versions
// depend on are asked, and they are matched with the rule the server uses.
export const ReaderPreview = ({
  versions,
}: {
  versions: IPreviewVersion[];
}) => {
  const [facts, setFacts] = useState<string[]>([]);
  const tags = [
    ...new Set(
      versions.flatMap(({ when, who }) =>
        [who, when].flatMap((e) => (e ? tagsIn(e) : []))
      )
    ),
  ];
  const held = new Set(facts);
  const shown = versions.filter(
    (v) => matches(v.who, held) && matches(v.when, held)
  );

  return (
    <Box data-testid="reader-preview">
      {tags.length > 0 && (
        <>
          <Typography variant="body2">
            Tick what is true of the reader:
          </Typography>
          <FormGroup row sx={{ mb: 1 }}>
            {tags.map((tag) => (
              <FormControlLabel
                control={
                  <Checkbox
                    checked={held.has(tag)}
                    onChange={(event) =>
                      setFacts(
                        event.target.checked
                          ? [...facts, tag]
                          : facts.filter((f) => f !== tag)
                      )
                    }
                  />
                }
                key={tag}
                label={tagWords(tag)}
              />
            ))}
          </FormGroup>
        </>
      )}
      {shown.length === 0 ? (
        <Typography>This reader sees none of it.</Typography>
      ) : (
        shown.map((v) => <ContentHtml html={v.html} key={v.slug} />)
      )}
    </Box>
  );
};
