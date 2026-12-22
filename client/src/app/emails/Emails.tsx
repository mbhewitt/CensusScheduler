"use client";

import {
  Box,
  Button,
  Card,
  CardContent,
  Container,
  Typography,
} from "@mui/material";
import Link from "next/link";
import { useContext } from "react";

import { EditableContent } from "@/components/content/EditableContent";
import { Hero } from "@/components/layout/Hero";
import { EMAIL_TEMPLATES } from "@/lib/emailTemplates";
import { DeveloperModeContext } from "@/state/developer-mode/context";
import { SessionContext } from "@/state/session/context";
import { checkIsSuperAdmin } from "@/utils/checkIsRoleExist";

const FIELD_HELP: Record<string, string> = {
  before: 'the old day and time, e.g. "2027-08-28 09:00–12:00"',
  by: 'who did it, e.g. "by Chipper"',
  date: "the day the pass is valid from",
  day: 'the shift\'s day, e.g. "Friday 2027-08-27"',
  details: "what still needs doing (who isn't reviewed, how many checked in)",
  label: "what the link is, as the tablet named it",
  position: "the position's name",
  shiftName: "the shift's name",
  shifts: "the shifts that most need people, each with its sign-up link",
  unsubscribe: "the unsubscribe link",
  time: "the shift's time",
  url: "the link",
  volunteer: "the volunteer whose slot opened",
  what: '"volunteer shifts", or "<type> shifts" for one shift type',
  when: "the shift's day and time",
  year: "the burn year",
  decision: 'the choice made, e.g. "Census Lab"',
  form: "the form's title",
  link: "a link into the app",
  name: "playa name (or default world name)",
  opens: 'when it opens, e.g. " It opens 2027-01-15." (blank once open)',
  shift: "the shift's name, day, time, notes and location",
  via: "a note when it came through pumpkin, otherwise blank",
};

// #795: every app email's subject and body, edited like the rest of the
// app copy.
export const Emails = () => {
  const {
    developerModeState: { accountType },
  } = useContext(DeveloperModeContext);
  const {
    sessionState: {
      user: { roleList },
    },
  } = useContext(SessionContext);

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
          The subject and text of the emails the app sends. Words in double
          curly brackets are filled in when the email is sent; keep them as
          typed. Edits are saved as a draft; the email keeps its current text
          until someone publishes the draft.
        </Typography>
        {checkIsSuperAdmin(accountType, roleList) && (
          <Button
            component={Link}
            href="/emails/catalog"
            sx={{ mb: 2 }}
            variant="outlined"
          >
            Email catalog: when each one goes, and to whom
          </Button>
        )}
        {EMAIL_TEMPLATES.map((t) => (
          <Card key={t.slug} sx={{ mb: 2 }}>
            <CardContent>
              <Typography component="h2" sx={{ mb: 1 }} variant="h6">
                {t.label}
              </Typography>
              <Typography color="text.secondary" variant="caption">
                Subject
              </Typography>
              <EditableContent
                fallbackHtml={`<p>${t.subject}</p>`}
                slug={`${t.slug}.subject`}
              />
              <Typography color="text.secondary" variant="caption">
                Body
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
