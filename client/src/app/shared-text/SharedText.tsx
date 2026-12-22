"use client";

import { Box, Card, CardContent, Container, Typography } from "@mui/material";

import { EditableContent } from "@/components/content/EditableContent";
import { Hero } from "@/components/layout/Hero";
import { FACTS } from "@/lib/facts";
import { FIELD_HELP, fieldHelpSlug, type FieldHelpKey } from "@/lib/fieldHelp";
import {
  CHECKLISTS,
  checklistHtml,
  checklistSlug,
} from "@/lib/sheetChecklists";

// #795 4c/4d: copy that isn't on one page: shared links and the printed
// shift-sheet checklists. Draft → publish like the rest of the copy.
export const SharedText = () => (
  <>
    <Hero
      imageStyles={{
        backgroundImage: "url(/banners/desk-group.jpg)",
        backgroundSize: "cover",
      }}
      text="Shared text"
    />
    <Container component="main" sx={{ mb: 6 }}>
      <Card sx={{ mb: 2 }}>
        <CardContent>
          <Typography component="h2" sx={{ mb: 1 }} variant="h6">
            Shared links and addresses
          </Typography>
          <Typography color="text.secondary" sx={{ mb: 2 }} variant="body2">
            Used in more than one place. Publish one of the specific links empty
            and it uses the general survey link. Publish a contact form address
            empty and that option stops emailing.
          </Typography>
          {FACTS.map((f) => (
            <Box key={f.slug} sx={{ mb: 2 }}>
              <Typography color="text.secondary" variant="caption">
                {f.label}
              </Typography>
              <EditableContent
                fallbackHtml={`<p>${f.value}</p>`}
                slug={f.slug}
              />
            </Box>
          ))}
        </CardContent>
      </Card>
      <Card sx={{ mb: 2 }}>
        <CardContent>
          <Typography component="h2" sx={{ mb: 1 }} variant="h6">
            Setup form help
          </Typography>
          <Typography color="text.secondary" sx={{ mb: 2 }} variant="body2">
            The line under each field of the shift type and position forms.
            Publish one empty to show no line.
          </Typography>
          {(Object.keys(FIELD_HELP) as FieldHelpKey[]).map((key) => (
            <Box key={key} sx={{ mb: 2 }}>
              <Typography color="text.secondary" variant="caption">
                {FIELD_HELP[key].label}
              </Typography>
              <EditableContent
                fallbackHtml={`<p>${FIELD_HELP[key].text}</p>`}
                slug={fieldHelpSlug(key)}
              />
            </Box>
          ))}
        </CardContent>
      </Card>
      <Card>
        <CardContent>
          <Typography component="h2" sx={{ mb: 1 }} variant="h6">
            Shift sheet checklists
          </Typography>
          <Typography color="text.secondary" sx={{ mb: 2 }} variant="body2">
            Printed on the shift lead sheets. One bullet per checkbox.
          </Typography>
          {Object.entries(CHECKLISTS).map(([category, items]) => (
            <Box key={category} sx={{ mb: 2 }}>
              <Typography color="text.secondary" variant="caption">
                {category}
              </Typography>
              <EditableContent
                fallbackHtml={checklistHtml(items)}
                slug={checklistSlug(category)}
              />
            </Box>
          ))}
        </CardContent>
      </Card>
    </Container>
  </>
);
