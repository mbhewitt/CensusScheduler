"use client";

import { Card, CardContent, Container, Typography } from "@mui/material";

import { EditableContent } from "@/components/content/EditableContent";
import { Hero } from "@/components/layout/Hero";
import { EMAIL_TEMPLATES } from "@/lib/emailTemplates";

const FIELD_HELP: Record<string, string> = {
  before: 'the old day and time, e.g. "2027-08-28 09:00–12:00"',
  by: 'who did it, e.g. "by Chipper"',
  decision: 'the choice made, e.g. "Census Lab"',
  form: "the form's title",
  link: "the app's address",
  name: "playa name (or world name)",
  opens: 'when it opens, e.g. " It opens 2027-01-15." (blank once open)',
  shift: "the shift's name, day, time, notes and location",
  via: "a note when it came through pumpkin, otherwise blank",
};

// #795 step 9: the shift emails' text, edited like the rest of the app copy.
export const Emails = () => {
  // render
  // ------------------------------------------------------------
  return (
    <>
      <Hero
        imageStyles={{
          backgroundImage: "url(/banners/desk-group.jpg)",
          backgroundSize: "cover",
        }}
        text="Emails"
      />
      <Container component="main" sx={{ mb: 6 }}>
        <Typography sx={{ mb: 2 }}>
          The text of the emails volunteers get about their shifts and forms.
          Words in double curly brackets are filled in when the email is sent;
          keep them as typed. Edits are saved as a draft; the email keeps its
          current text until someone publishes the draft.
        </Typography>
        {EMAIL_TEMPLATES.map((t) => (
          <Card key={t.slug} sx={{ mb: 2 }}>
            <CardContent>
              <Typography component="h2" sx={{ mb: 1 }} variant="h6">
                {t.label}
              </Typography>
              <EditableContent fallbackHtml={t.html} slug={t.slug} />
              <Typography color="text.secondary" sx={{ mt: 1 }} variant="body2">
                {t.fields.map((f) => `{{${f}}} = ${FIELD_HELP[f]}`).join(" · ")}
              </Typography>
            </CardContent>
          </Card>
        ))}
      </Container>
    </>
  );
};
