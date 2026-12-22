"use client";

import {
  Login as LoginIcon,
  ManageAccounts as ManageAccountsIcon,
} from "@mui/icons-material";
import {
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  Container,
  Stack,
  Typography,
} from "@mui/material";
import Link from "next/link";
import { useContext, useEffect, useState } from "react";

import { VolunteerInfo } from "@/app/volunteers/[shiftboardId]/info/VolunteerInfo";
import { EditableContent } from "@/components/content/EditableContent";
import { Hero } from "@/components/layout/Hero";
import { useDeviceProvisioned } from "@/hooks/useDeviceProvisioned";
import { DeveloperModeContext } from "@/state/developer-mode/context";
import { SessionContext } from "@/state/session/context";
import { checkIsAuthenticated } from "@/utils/checkIsRoleExist";
import { isPwaStandalone } from "@/utils/isPwa";

// One section of the Burning Man volunteering page template (#856).
const HomeSection = ({
  children,
  id,
  title,
}: {
  children: React.ReactNode;
  id?: string;
  title?: string;
}) => (
  <Box component="section" id={id}>
    {title && (
      <Typography component="h2" sx={{ mb: 2 }} variant="h4">
        {title}
      </Typography>
    )}
    <Card>
      <CardContent sx={{ "& h2": { typography: "h5" } }}>{children}</CardContent>
    </Card>
  </Box>
);

// isPublicView: /home shows the signed-out Home to anyone, so SuperAdmins
// can edit its copy (#795).
export const Home = ({ isPublicView = false }: { isPublicView?: boolean }) => {
  // context
  // ------------------------------------------------------------
  const {
    developerModeState: { accountType },
  } = useContext(DeveloperModeContext);
  const {
    sessionState: {
      settings: { isAuthenticated: isAuthenticatedSession },
      user: { playaName, shiftboardId, worldName },
    },
  } = useContext(SessionContext);

  const isAuthenticated = checkIsAuthenticated(
    accountType,
    isAuthenticatedSession
  );
  const isOAuthConfigured = process.env.NEXT_PUBLIC_OKTA_ENABLED === "true";
  const isPinEnabled = process.env.NEXT_PUBLIC_PIN_ENABLED !== "false";
  // Installed-PWA sign-ins get a long-lived session (see /api/auth/okta).
  // Detected after mount, so SSR renders the plain href.
  const [isPwa, setIsPwa] = useState(false);
  useEffect(() => setIsPwa(isPwaStandalone()), []);

  const oktaHref = isPwa ? "/api/auth/okta?pwa=1" : "/api/auth/okta";
  // On a provisioned tablet the sign-in CTA must route to /sign-in (passcode),
  // not straight to Okta — the tablet is passcode-only (matches SignIn, per
  // Mew 2026-08-26). `undefined` while the device check is in flight, so we
  // show a disabled placeholder for that brief window (no Okta flash).
  const isProvisionedTablet = useDeviceProvisioned();
  // PIN sign-in is the on-playa signal (same convention as
  // ShareButton/VolunteerInfo). On-playa the recruitment-oriented "How to
  // Volunteer" / "Volunteer Roles" copy doesn't apply (volunteers are already
  // here and sign in with a passcode), so that block stays gated off-playa.
  // The Hive "Learn More" section, however, now shows on-playa too: its links
  // are wired through OfflineLink so volunteers can email themselves the Hive
  // link to follow up from home (#643, folds in #630).
  // Build flag OR a provisioned tablet — a lab tablet gets the on-playa welcome
  // copy ("sign in with your passcode") even on the cloud/prod origin.
  const isOnPlaya = isPinEnabled || isProvisionedTablet === true;

  // Signed in, Home is your checklist page (#814, Chipper 2026-11-27).
  if (isAuthenticated && shiftboardId && !isPublicView) {
    return <VolunteerInfo shiftboardId={shiftboardId} />;
  }

  // render
  // ------------------------------------------------------------
  return (
    <>
      <Hero
        imageStyles={{
          backgroundImage: "url(/banners/camp-at-day.jpg)",
          backgroundSize: "cover",
        }}
        text="Home"
      />
      <Container component="main" maxWidth="md">
        <Box component="section">
          <Box sx={{ mb: 2, "& h2": { typography: "h4" } }}>
            <EditableContent
              fallbackHtml="<h2>2027 Black Rock City Census volunteer shifts will be released in June.</h2>"
              slug="home.headline"
            />
          </Box>
          {isOnPlaya ? (
            <EditableContent
              fallbackHtml="<p>Welcome to the Census Lab! Sign in below with your passcode to view your shifts and schedule.</p>"
              slug="home.intro.playa"
            />
          ) : (
            <EditableContent
              fallbackHtml={`<p>Sign in below with your Burner Profile to view shift requirements and sign up. Don't have a Burner Profile yet? Create one at <a href="https://profiles.burningman.org">profiles.burningman.org</a>.</p>`}
              slug="home.intro.web"
            />
          )}
          {/*
           * Login affordance sits between the header and the body copy
           * (per Chipper + Mew, 2026-05-25). Auth state drives the content:
           *   - authenticated → "View your account" link to /info
           *   - unauth + Okta enabled (off-playa) → Okta SSO button
           *   - unauth + PIN enabled (on-playa) → link to /sign-in for
           *     the passcode form (volunteer dropdown stays off Home)
           */}
          <Stack alignItems="center" sx={{ mb: 3 }}>
            {isAuthenticated ? (
              <Button
                component={Link}
                href={`/volunteers/${shiftboardId}/info`}
                size="large"
                startIcon={<ManageAccountsIcon />}
                variant="contained"
              >
                Welcome, {playaName} &quot;{worldName}&quot; — view your account
              </Button>
            ) : isProvisionedTablet === undefined ? (
              <Button
                disabled
                size="large"
                startIcon={<CircularProgress size="1rem" />}
                variant="contained"
              >
                Sign in to Census
              </Button>
            ) : isProvisionedTablet ? (
              <Button
                component={Link}
                href="/sign-in"
                size="large"
                startIcon={<LoginIcon />}
                variant="contained"
              >
                Sign in to Census
              </Button>
            ) : isOAuthConfigured ? (
              <Button
                component="a"
                href={oktaHref}
                size="large"
                startIcon={<LoginIcon />}
                variant="contained"
              >
                Sign in to Census
              </Button>
            ) : isPinEnabled ? (
              <Button
                component={Link}
                href="/sign-in"
                size="large"
                startIcon={<LoginIcon />}
                variant="contained"
              >
                Sign in with passcode
              </Button>
            ) : null}
          </Stack>
        </Box>

        {/* Section headers from the Burning Man volunteering page template
            (burningman.org, e.g. Greeters), copy as offered to the volunteer
            coordinator on #856. The slug "home.overview" is kept so published
            edits of the old Overview carry over. Recruiting sections are
            hidden on playa (#629). */}
        <HomeSection title="Who We Are">
          <EditableContent
            fallbackHtml="<p>Black Rock City (BRC) Census is an all-volunteer team that gathers data about the people who make Black Rock City: who comes, where they come from, and how the city changes from year to year. That data serves a vital purpose for Burning Man, and it&#39;s just plain interesting to know.</p>"
            slug="home.overview"
          />
        </HomeSection>

        <HomeSection title="What We Do">
          <EditableContent
            fallbackHtml="<p>On playa we randomly sample Burners as they arrive at Gate Road and BRC Airport. We enter that data in the Census Lab, and we share a preliminary report on Friday. After the event we invite everyone to the online survey, and a year-round team turns the results into the Black Rock City Census Population Analysis.</p>"
            slug="home.what-we-do"
          />
          {/* External data site — dead offline (#629). */}
          {!isOnPlaya && (
            <EditableContent
              fallbackHtml={`<p>Check out the <a href="https://blackrockcitycensus.org/index.html">Black Rock City Census Population Analysis</a> to explore our data.</p>`}
              slug="home.overview.data"
            />
          )}
        </HomeSection>

        {!isOnPlaya && (
          <>
            <HomeSection title="Who You Are">
              <EditableContent
                fallbackHtml="<ul><li>Punctual and mobile, happy out on Gate Road at any hour</li><li>Enthusiastic communicators who can make a survey sound fun</li><li>Quick, accurate typists with an eye for detail</li><li>Curious about data and the people behind it</li></ul>"
                slug="home.who-you-are"
              />
            </HomeSection>

            <HomeSection title="What We Need">
              <EditableContent
                fallbackHtml="<p>Volunteers for on-playa shifts during the event, and a year-round crew for analysis, writing, visualization and planning. Training for each role is in our Census Community on Hive.</p>"
                slug="home.what-we-need"
              />
            </HomeSection>

            <HomeSection id="volunteer-roles" title="Volunteer Roles">
              <EditableContent
                fallbackHtml={`<p>Brief descriptions of the various volunteer roles are below. More information about roles and the training necessary for each can be found in our <a href="https://hive.burningman.org/spaces/14264554/content">Census Community on Hive</a>.</p><p><strong>Random Samplers</strong> are stationed on Gate Road or BRC Airport as Burners arrive on playa. They collect basic demographic information from randomly selected participants. Good mobility, punctuality, enthusiasm, and communication skills are essential!</p><p><strong>Traffic Tamers</strong> team up with Random Samplers on Gate Road to work the lanes of traffic ahead of the sampling point, getting participants excited about filling out the brief sampling form. Mobility, punctuality, and enthusiasm are all important traits!</p><p><strong>Census Lab Hosts</strong> welcome visitors to the Census Lab. They answer participants&apos; questions about the Census and invite them to participate in a variety of ways.</p><p><strong>Pop-up Lab Hosts</strong> travel on our Census transport vehicle, the Data Beast, to a random location on playa to educate participants about Census and invite them to write in the Field Notes Journals.</p><p><strong>Data Entry</strong> volunteers assist on playa, entering the data collected during random sampling shifts. This role calls for quick and accurate typists with good attention to detail!</p><p><strong>Data Disseminators</strong> assist with on-playa outreach, distributing our Friday preliminary report out to major areas within BRC and encouraging participants to fill out the online survey at the end of the event. These volunteers must be friendly, mobile and clear communicators.</p><p>A core team of dedicated Census volunteers work year-round to help with data analysis and visualization, blog post writing and editing, pre-Burn planning, and other tasks.</p><p>If any of these sound like good fits for you or if you would like to make an impact some other way, contact <a href="mailto:censusvolunteercoordinators@burningman.org">censusvolunteercoordinators@burningman.org</a> and let us know how you want to participate! We suggest reading through the <a href="https://hive.burningman.org/spaces/14264554/content">Black Rock City Census Community on Hive</a> first.</p>`}
                slug="home.volunteer-roles"
              />
            </HomeSection>

            {/* the header is part of the copy: its wording is still open */}
            <HomeSection>
              <EditableContent
                fallbackHtml={`<h2>Ready to be counted… or to do the counting?</h2><p><a href="${isOAuthConfigured ? "/api/auth/okta" : "/sign-in"}">Sign in</a> with your Burner Profile to see shifts and sign up. Questions or other ideas? <a href="/contact">Contact us</a>, or come say hi on the <a href="https://discord.gg/jcWuyYDGcn">Census Discord</a>.</p>`}
                slug="home.cta"
              />
            </HomeSection>
          </>
        )}

        {/* Hive links are dead offline, so OfflineLink turns them into "email
            this to me" actions on playa (#643, #630). */}
        <HomeSection title="Learn More about BRC Census">
          <EditableContent
            fallbackHtml={`<p>The <a href="https://hive.burningman.org/spaces/14264554/content">Black Rock City Census Community on Hive</a> is the best place to get all the information you need about who we are and what we do. You will also get the most up-to-date information about volunteering. On Hive, you can learn about how we gather and use data, see the various roles available for volunteers, meet the leadership team, get a calendar of our upcoming events, and complete the training you need to volunteer (this varies by role). If you do not yet have a Burner Profile, create one at <a href="https://profiles.burningman.org">profiles.burningman.org</a>. Once that's done, return here and <a href="https://hive.burningman.org/spaces/14264554/">click this link</a> to log in and view our Census community on Hive.</p>`}
            slug="home.learn-more"
          />
        </HomeSection>
      </Container>
    </>
  );
};
