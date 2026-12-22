"use client";

import {
  CalendarMonth as CalendarIcon,
  Download as DownloadIcon,
  Share as ShareIcon,
} from "@mui/icons-material";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Container,
  Divider,
  Link as MuiLink,
  Stack,
  Typography,
} from "@mui/material";
import { enqueueSnackbar } from "notistack";
import useSWR from "swr";

import { EditableContent } from "@/components/content/EditableContent";
import { Hero } from "@/components/layout/Hero";
import { fetcherGet } from "@/utils/fetcher";
import { formatLongDateTime } from "@/utils/formatDateTime";

const BASE = "/census-reminders/survey-";
const SHARE_TEXT =
  "Help count Black Rock City (BRC)! Add a reminder to fill out the BRC Census survey:";

interface IReminders {
  qr: null | { png: string; svg: string };
  reminders: {
    key: string;
    label: string;
    local: string;
    recommended: boolean;
  }[];
  year: null | string;
}

export const CensusSurveyReminders = () => {
  const { data } = useSWR<IReminders>("/api/census-reminders", fetcherGet);
  const reminders = data?.reminders ?? [];
  const recommended = reminders.filter((r) => r.recommended);
  const pageUrl =
    typeof window !== "undefined"
      ? window.location.href
      : "https://volunteers.census.burningman.org/census-survey-reminders";

  const handleShare = async () => {
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: "Census survey reminder",
          text: SHARE_TEXT,
          url: pageUrl,
        });
        return;
      } catch {
        // user canceled or share failed — fall through to copy
      }
    }
    try {
      await navigator.clipboard.writeText(`${SHARE_TEXT} ${pageUrl}`);
      enqueueSnackbar("Link copied to clipboard", { variant: "success" });
    } catch {
      enqueueSnackbar(pageUrl, { variant: "info" });
    }
  };

  return (
    <>
      <Hero
        imageStyles={{
          backgroundImage: "url(/banners/question-seamless.jpg)",
          backgroundSize: "300px 300px",
        }}
        text="Census survey reminders"
      />
      <Container component="main" sx={{ mb: 6 }}>
        <Box component="section" sx={{ mb: 3 }}>
          <Card>
            <CardContent>
              <Typography component="div" sx={{ mb: 2 }}>
                <EditableContent
                  fallbackHtml={"<p>Help us count Black Rock City (BRC)! Add a calendar reminder now so you don't forget to fill out the <strong>BRC Census survey</strong> after the event. You can add these to any calendar app — no login needed — and share this page with other Burners.</p>"}
                  slug="reminders.intro"
                />
              </Typography>

              {/* Primary CTA */}
              {recommended.length > 0 && (
                <>
                  <Button
                    component="a"
                    href={`${BASE}recommended.ics`}
                    variant="contained"
                    color="primary"
                    size="large"
                    startIcon={<CalendarIcon />}
                    // card links colour their spans pink, which hides the icon
                    sx={{ "& .MuiButton-startIcon": { color: "inherit" }, mb: 1 }}
                  >
                    Add the recommended reminders
                  </Button>
                  <Typography
                    color="text.secondary"
                    component="div"
                    sx={{ mb: 2 }}
                    variant="body2"
                  >
                    {recommended.map((r) => (
                      <div key={r.key}>{formatLongDateTime(r.local)}</div>
                    ))}
                  </Typography>
                </>
              )}
              {data && !reminders.length && (
                <Alert severity="info" sx={{ mb: 2 }}>
                  <EditableContent
                    fallbackHtml={
                      "<p>The dates for the next event aren't set yet, so there are no reminders to add. Please check back closer to the event.</p>"
                    }
                    slug="reminders.none"
                  />
                </Alert>
              )}

              <Button
                onClick={handleShare}
                variant="outlined"
                color="secondary"
                startIcon={<ShareIcon />}
              >
                Share the Census reminder
              </Button>
            </CardContent>
          </Card>
        </Box>

        {/* Individual reminders */}
        {reminders.length > 0 && (
          <Box component="section" sx={{ mb: 3 }}>
            <Card>
              <CardContent>
                <Typography variant="h6" sx={{ mb: 1 }}>
                  Prefer to pick your own?
                </Typography>
                <Typography color="text.secondary" variant="body2" sx={{ mb: 2 }}>
                  Add any single reminder:
                </Typography>
                <Stack spacing={1}>
                  {reminders.map((r) => (
                    <Box key={r.key}>
                      <MuiLink href={`${BASE}${r.key}.ics`} sx={{ fontWeight: 500 }}>
                        {r.label}
                      </MuiLink>{" "}
                      <Typography component="span" color="text.secondary" variant="body2">
                        — {formatLongDateTime(r.local)}
                      </Typography>
                    </Box>
                  ))}
                </Stack>
                <Divider sx={{ my: 2 }} />
                <MuiLink
                  href={`${BASE}all.ics`}
                  color="text.secondary"
                  variant="body2"
                >
                  Add every reminder ({reminders.length})
                </MuiLink>
              </CardContent>
            </Card>
          </Box>
        )}

        {/* Offline QR */}
        {data?.qr && (
          <Box component="section" sx={{ mb: 3 }}>
            <Card>
              <CardContent>
                <Typography variant="h6" sx={{ mb: 1 }}>
                  Add a reminder offline (QR code)
                </Typography>
                <Typography color="text.secondary" component="div" sx={{ mb: 2 }} variant="body2">
                  <EditableContent
                    fallbackHtml={"<p>Scan this QR code to add a Census reminder directly to a supported phone. The event can be added <strong>offline</strong> — the survey link inside it will work once you're back online.</p>"}
                    slug="reminders.qr"
                  />
                </Typography>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={data.qr.png}
                  alt="QR code that adds a Census survey reminder to your phone's calendar (works offline)"
                  width={220}
                  height={220}
                  style={{ maxWidth: "100%", height: "auto", display: "block" }}
                />
                <Stack direction="row" spacing={2} sx={{ mt: 2 }}>
                  <Button component="a" href={data.qr.png} download="census-reminder-qr.png" startIcon={<DownloadIcon />} size="small">
                    Download QR (PNG)
                  </Button>
                  <Button component="a" href={data.qr.svg} download="census-reminder-qr.svg" startIcon={<DownloadIcon />} size="small">
                    Print-quality QR (SVG)
                  </Button>
                </Stack>
              </CardContent>
            </Card>
          </Box>
        )}

        {/* Fallback */}
        {reminders.length > 0 && (
          <Box component="section">
            <Card>
              <CardContent>
                <Typography variant="h6" sx={{ mb: 1 }}>
                  Reminder didn&apos;t open?
                </Typography>
                <Typography color="text.secondary" component="div" variant="body2">
                  <EditableContent
                    fallbackHtml={"<p>Tapping a link above downloads a small <code>.ics</code> calendar file. On most phones it opens your calendar app automatically — just tap <strong>Add</strong>. If it doesn't open on its own, open the downloaded file from your Downloads or Files app, or try a different calendar app. On a computer, open the downloaded file with Apple Calendar, Google Calendar (import), or Outlook.</p>"}
                    slug="reminders.fallback"
                  />
                </Typography>
              </CardContent>
            </Card>
          </Box>
        )}
      </Container>
    </>
  );
};
