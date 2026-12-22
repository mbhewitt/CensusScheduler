"use client";

import {
  Check as CheckIcon,
  Close as CloseIcon,
  Warning as WarningIcon,
} from "@mui/icons-material";
import {
  Box,
  Button,
  Card,
  CardActions,
  CardContent,
  Checkbox,
  CircularProgress,
  Container,
  FormControlLabel,
  Stack,
  Typography,
} from "@mui/material";
import { useRouter } from "next/navigation";
import { useSnackbar } from "notistack";
import { useContext, useState } from "react";
import useSWR from "swr";
import useSWRMutation from "swr/mutation";

import { EditableContent } from "@/components/content/EditableContent";
import { ErrorPage } from "@/components/general/ErrorPage";
import { Loading } from "@/components/general/Loading";
import { SnackbarText } from "@/components/general/SnackbarText";
import { Hero } from "@/components/layout/Hero";
import type {
  IReqRoleBehavioralStandardsItem,
  IResRoleRowItem,
} from "@/components/types/roles";
import {
  ROLE_BEHAVIORAL_STANDARDS_ID,
  SESSION_ROLE_ITEM_ADD,
} from "@/constants";
import { DeveloperModeContext } from "@/state/developer-mode/context";
import { SessionContext } from "@/state/session/context";
import { ensure } from "@/utils/ensure";
import { fetcherGet, fetcherTrigger } from "@/utils/fetcher";
import { signOut } from "@/utils/signOut";

// UX-58: jump links for a long page
const SECTIONS = [
  { id: "purpose", label: "Purpose" },
  { id: "communication", label: "Contacts" },
  { id: "general", label: "Any setting" },
  { id: "black-rock-city", label: "In Black Rock City" },
  { id: "lab-coat", label: "In a lab coat" },
  { id: "team", label: "Fellow team members" },
  { id: "outcomes", label: "Outcomes" },
  { id: "sign", label: "Go to signing" },
];

// what an editor starts from (#795): the role alias only, nobody by name
const CONTACTS_HTML =
  "<p>Volunteer Coordinators, members of BRC Census management, and other key volunteers maintain (and regularly check) their Burning Man email addresses to enable communication in the off-season. The Census Management group alias census@burningman.org can always be used to bring issues to the attention of BRC Census leadership. If direct communication with another member of BRC Census leadership is preferred, the group alias can be used to request contact information.</p>";

interface IBehavioralStandardsProps {
  shiftboardId: string;
}

export const BehavioralStandards = ({
  shiftboardId,
}: IBehavioralStandardsProps) => {
  // context
  // ------------------------------------------------------------
  const {
    sessionDispatch,
    sessionState: {
      settings: { isAuthenticated },
      user: { playaName, worldName },
    },
  } = useContext(SessionContext);

  const { developerModeDispatch } = useContext(DeveloperModeContext);

  // state
  // ------------------------------------------------------------
  const [isSignedChecked, setIsSignedChecked] = useState(false);
  const [isDeclinedLoading, setIsDeclinedLoading] = useState(false);
  const [isSignedLoading, setIsSignedLoading] = useState(false);

  // fetching, mutation, and revalidation
  // ------------------------------------------------------------
  const {
    data,
    error,
  }: {
    data: IResRoleRowItem;
    error: Error | undefined;
  } = useSWR(`/api/roles/${ROLE_BEHAVIORAL_STANDARDS_ID}`, fetcherGet);
  const { isMutating, trigger } = useSWRMutation(
    "/api/roles/behavioral-standards",
    fetcherTrigger
  );

  // other hooks
  // ------------------------------------------------------------
  const router = useRouter();
  const { enqueueSnackbar } = useSnackbar();

  // logic
  // ------------------------------------------------------------
  if (error) return <ErrorPage />;
  if (!data) return <Loading />;

  const handleDecline = async () => {
    try {
      const body: IReqRoleBehavioralStandardsItem = {
        isBehavioralStandardsSigned: false,
        shiftboardId: ensure(shiftboardId),
      };

      // update database
      setIsDeclinedLoading(true);
      await trigger({
        body,
        method: "POST",
      });
      setIsDeclinedLoading(false);

      enqueueSnackbar(
        <SnackbarText>
          <strong>
            {playaName} &quot;{worldName}
            &quot;
          </strong>{" "}
          has declined the <strong>Behavioral Standards Agreement</strong>
        </SnackbarText>,
        {
          variant: "warning",
        }
      );
      signOut(
        developerModeDispatch,
        enqueueSnackbar,
        isAuthenticated,
        playaName,
        router,
        sessionDispatch,
        worldName
      );
    } catch (error) {
      if (error instanceof Error) {
        enqueueSnackbar(
          <SnackbarText>
            <strong>{error.message}</strong>
          </SnackbarText>,
          {
            persist: true,
            variant: "error",
          }
        );
      }

      throw error;
    }
  };
  const handleSign = async () => {
    try {
      const body: IReqRoleBehavioralStandardsItem = {
        isBehavioralStandardsSigned: true,
        shiftboardId: ensure(shiftboardId),
      };

      // update database
      setIsSignedLoading(true);
      await trigger({
        body,
        method: "POST",
      });
      setIsSignedLoading(false);
      // update state
      sessionDispatch({
        payload: {
          id: ROLE_BEHAVIORAL_STANDARDS_ID,
          name: data.name,
        },
        type: SESSION_ROLE_ITEM_ADD,
      });

      enqueueSnackbar(
        <SnackbarText>
          <strong>
            {playaName} &quot;{worldName}
            &quot;
          </strong>{" "}
          has signed the <strong>Behavioral Standards Agreement</strong>
        </SnackbarText>,
        {
          variant: "success",
        }
      );

      // route to volunteer info page (replaces the old account page)
      router.push(`/volunteers/${shiftboardId}/info`);
    } catch (error) {
      if (error instanceof Error) {
        enqueueSnackbar(
          <SnackbarText>
            <strong>{error.message}</strong>
          </SnackbarText>,
          {
            persist: true,
            variant: "error",
          }
        );
      }

      throw error;
    }
  };

  // render
  // ------------------------------------------------------------
  return (
    <>
      <Hero
        imageStyles={{
          backgroundImage: "url(/banners/flags.jpg)",
          backgroundSize: "cover",
        }}
        text="Behavioral Standards Agreement"
      />
      <Container component="main">
        <Box component="section">
          <Card>
            <CardContent>
              <Stack alignItems="center" direction="row">
                <WarningIcon
                  color="secondary"
                  fontSize="large"
                  sx={{ mr: 1 }}
                />
                <Typography>
                  All members of the BRC Census volunteer team are asked to
                  review and digitally sign this document.
                </Typography>
              </Stack>
            </CardContent>
          </Card>
        </Box>
        <Box component="section">
          <Card>
            <CardContent>
              <EditableContent
                fallbackHtml="<p><strong>In short:</strong> treat everyone with respect. Violence, harassment, discrimination and misuse of authority are never acceptable. Take extra care when you are wearing Census gear. If something goes wrong, tell Census leadership. The full text below is what you are agreeing to.</p>"
                slug="standards.summary"
              />
              <Stack
                aria-label="Sections"
                component="nav"
                direction="row"
                spacing={1}
                useFlexGap
                sx={{ flexWrap: "wrap" }}
              >
                {SECTIONS.map(({ id, label }) => (
                  <Button
                    href={`#${id}`}
                    key={id}
                    size="small"
                    variant="outlined"
                  >
                    {label}
                  </Button>
                ))}
              </Stack>
            </CardContent>
          </Card>
        </Box>
        <Box component="section" id="purpose" sx={{ scrollMarginTop: 80 }}>
          <Typography component="h2" variant="h4" sx={{ mb: 2 }}>
            Purpose Statement
          </Typography>
          <Card>
            <CardContent>
              <Typography>
                Burning Man&apos;s culture honors and promotes freedom of
                expression, unless and until that expression harms others. Black
                Rock City is also a place where people test boundaries and
                explore their limits. All members of the BRC Census team are
                expected to navigate these inherent contradictions while doing
                their best to be respectful and thoughtful of the people who may
                be impacted by their actions.
              </Typography>
              <Typography>
                This document describes several different settings and
                situations, and provides general guidelines for expectations of
                behavior of all members of the BRC Census team. The first
                section outlines general guidelines that are applicable to any
                setting and any time. The second addresses specific situations
                which might arise in Black Rock City, and the third addresses
                expectations specific to volunteers when they are actively
                representing the BRC Census team. The fourth section discusses
                situations that may occur between members of the BRC Census
                team.
              </Typography>
              <Typography>
                Additional information is provided about potential outcomes if a
                report of concerning behavior is received, and about available
                resources for communicating with members of BRC Census
                leadership. It is required for each member of the BRC Census
                team to agree to the terms and sign this document prior to their
                first volunteer shift. Concerns or questions that need to be
                resolved prior to signing should be sent to
                censusvolunteercoordinators@burningman.org.
              </Typography>
            </CardContent>
          </Card>
        </Box>
        <Box component="section" id="communication" sx={{ scrollMarginTop: 80 }}>
          <Typography component="h2" variant="h4" sx={{ mb: 2 }}>
            Methods and Expectations of Communication
          </Typography>
          <Card>
            <CardContent>
              <Typography>
                Members of BRC Census leadership are committed to being
                available to any member of the BRC Census team who wishes to
                share feedback, thoughts, concerns, requests for assistance, or
                any other communication. As Black Rock City staff, these
                individuals have access to a wide range of resources available
                to them to help them to do their jobs and navigate difficult
                situations. They rely on their fellow team members to notify
                them of issues which could require these resources.
              </Typography>
              {/* editable (#795). Not re-indented, so that this change doesn't
                  reprint the lines inside in a public diff */}
              <EditableContent
                fallbackHtml={CONTACTS_HTML}
                slug="standards.contacts"
              >
              <Typography>
                Volunteer Coordinators, members of BRC Census management, and
                other key volunteers maintain (and regularly check) their
                Burning Man email addresses to enable communication in the
                off-season. The Census Management group alias
                census@burningman.org can always be used to bring issues to the
                attention of BRC Census leadership. (As of June 2026, the members
                of this group alias are Random-Census Manager, Rescue-Asst.
                Manager, Captain Mew-Scheduling Coordinator. They are also
                reachable at random@burningman.org, ann.norton@burningman.org,
                and mu@burningman.org). If direct
                communication with another member of BRC Census leadership is
                preferred, the group alias can be used to request contact
                information.
              </Typography>
              </EditableContent>
              <Typography>
                On-playa, members of BRC Census leadership can be found at the
                Census Lab or reached via radio on the Census channel while
                shifts are active. Additional on-playa resources are made
                available by other teams, including peer mediators, private
                locations for conversations outside of Census Lab, etc.
              </Typography>
              <Typography>
                If a situation ever arises in which a member of the BRC Census
                team feels uncomfortable bringing an issue to the members of BRC
                Census leadership at large, they may ask to discuss the
                situation privately with the member of leadership with whom they
                feel most comfortable. That individual will be able to provide
                resources outside of BRC Census, such as the People and Ops team
                within Burning Man Project, so that an appropriate resolution
                can be found.
              </Typography>
            </CardContent>
          </Card>
        </Box>
        <Box component="section" id="general" sx={{ scrollMarginTop: 80 }}>
          <Typography component="h2" variant="h4" sx={{ mb: 2 }}>
            General Expectations in any Setting
          </Typography>
          <Card>
            <CardContent>
              <Typography>
                All people everywhere have a right to live. They have a right to
                feel safe, and a right to be treated as equals by the people
                around them. They have a right to communicate their needs and
                desires, and a right to be heard. It is the fervent hope of the
                members of BRC Census leadership that no member of our team
                disagrees with these sentiments.
              </Typography>
              <Typography>
                Acts or threats of violence or harassment at any time, toward
                any person, are inappropriate. So, too, are misuses of power or
                authority, such as any attempt at intimidation or exploitation.
                Sexual assault or unsolicited sexual contact of any kind,
                destruction or theft of property, or attempts thereof, are
                similarly inappropriate. Discrimination against any person based
                on any irrelevant demographic factor is also inappropriate at
                any time and in any setting.
              </Typography>
            </CardContent>
          </Card>
        </Box>
        <Box component="section" id="black-rock-city" sx={{ scrollMarginTop: 80 }}>
          <Typography component="h2" variant="h4" sx={{ mb: 2 }}>
            Expectations within Black Rock City
          </Typography>
          <Card>
            <CardContent>
              <Typography>
                Black Rock City is a setting that invites experimentation.
                Participants are encouraged to push their own boundaries and
                explore possibilities that would be impossible anywhere else.
                This is part of why people (including members of the BRC Census
                team!) expend so much effort to go to Black Rock City. However,
                it is important to remember that when we explore limits and
                boundaries, we often infringe on others in ways both foreseeable
                and unforeseeable.
              </Typography>
              <Typography>
                Pranks or jokes can cause more harm than expected or intended.
                Art can inspire strong and sudden emotions or feelings of
                offense or discomfort, sometimes intended by the artists and
                sometimes not. In these situations, members of the BRC Census
                team are expected to do their best to speak up for their own
                needs while also keeping the needs of others in mind.
              </Typography>
              <Typography>
                While exploring Black Rock City, it is our hope that all members
                of the BRC Census team will endeavor to behave with honesty,
                integrity, and empathy. It is hoped that our team members will
                create art, invent pranks, and speak out when something feels
                especially right or especially wrong. It is also our hope that
                they will listen when others speak out in kind. When necessary,
                it is expected that team members will engage in conversations,
                seek other perspectives, offer apologies, and consider modifying
                their behavior in the future.
              </Typography>
            </CardContent>
          </Card>
        </Box>
        <Box component="section" id="lab-coat" sx={{ scrollMarginTop: 80 }}>
          <Typography component="h2" variant="h4" sx={{ mb: 2 }}>
            Expectations When in a Census Lab Coat
          </Typography>
          <Card>
            <CardContent>
              <Typography>
                In addition to the general expectations and the expectations in
                Black Rock City, there is an additional level of responsibility
                taken on by all BRC Census volunteers any time they are actively
                representing their team (e.g., wearing a BRC Census lab coat,
                BRC Census hoodie, etc.). When a person has a negative
                interaction with someone wearing Census regalia, there are risks
                of long-lasting impacts for the entire team.
              </Typography>
              <Typography>
                Members of the BRC Census team regularly ask Black Rock City
                residents (including members of other Burning Man staff and
                volunteer departments) to participate in or enable our research,
                or to conduct outreach on our behalf. Those data are critical to
                our team&apos;s overall reason for existing, and one of the best
                ways to encourage participation is by generating positive
                associations with the BRC Census team and its members. Whenever
                possible, BRC Census team members should keep this in mind and
                behave in a way that will make the people around them want to
                help us with our core mission.
              </Typography>
              <Typography>
                It is important to note that there may be situations where some
                degree of conflict is unavoidable. Participants who are eager to
                get to their camps may be frustrated at the delay on Gate Road,
                and members of other staff departments may not understand the
                need for them to modify their processes to allow BRC Census to
                operate smoothly. Well-meaning individuals may have thoughts on
                how BRC Census could improve processes, and may express
                displeasure if those suggestions are not immediately adopted.
              </Typography>
              <Typography>
                In these situations, members of the BRC Census team are expected
                to remain polite and respectful at all times. They are also
                encouraged (when applicable) to remain firm about their
                intention to follow existing procedures according to the
                training and instruction they have received. In most cases, a
                Shift Lead or some other member of BRC Census leadership should
                be notified immediately so that they can take part in the
                conversation and take any appropriate action. Even if it is
                unnecessary or impossible to bring members of BRC Census
                leadership into the situation as it occurs, notification after
                the fact is critical so that any needed follow-up can occur.
              </Typography>
            </CardContent>
          </Card>
        </Box>
        <Box component="section" id="team" sx={{ scrollMarginTop: 80 }}>
          <Typography component="h2" variant="h4" sx={{ mb: 2 }}>
            Situations with Fellow Team Members
          </Typography>
          <Card>
            <CardContent>
              <Typography>
                Members of the BRC Census team are asked to help with a task
                that is nearly impossible: conducting careful, methodical,
                reliable science in the middle of a harsh environment during an
                unpredictable event. This is inherently stressful. The work also
                attracts people from a wide variety of backgrounds, interests,
                personalities, cultures, etc. It is important that all members
                of the BRC Census team approach each other with respect, keeping
                in mind all of the expectations listed in earlier sections of
                this document.
              </Typography>
              <Typography>
                If a conflict between members of the BRC Census team occurs, it
                is expected that each team member will remain polite and
                respectful. If the conflict could lead to an interruption in
                responsibilities, it is vitally important that team members
                request assistance from a Shift Lead or some other member of BRC
                Census leadership. (Even if no interruption of responsibilities
                is likely, this step is highly encouraged!)
              </Typography>
              <Typography>
                In some cases, the environment or situation may preclude
                immediate resolution to an issue between team members. In some
                cases, BRC Census team members may be asked to hold off on
                further discussion or action until a safer and more appropriate
                setting can be arranged and all participants have had time for
                any necessary self-care. In these cases, team members may be
                asked to accept an alternate role, lane assignment, etc. to
                prevent recurrence or exacerbation of an issue during a shift.
              </Typography>
              <Typography>
                Even if it is unnecessary or impossible to bring members of BRC
                Census leadership into the situation as it occurs, notification
                after the fact is critical. The members of BRC Census leadership
                cannot address issues if they are not aware of them, and
                patterns of behavior cannot be identified unless each individual
                behavior is reported to the appropriate members of the team.
              </Typography>
            </CardContent>
          </Card>
        </Box>
        <Box component="section" id="outcomes" sx={{ scrollMarginTop: 80 }}>
          <Typography component="h2" variant="h4" sx={{ mb: 2 }}>
            Potential Outcomes
          </Typography>
          <Card>
            <CardContent>
              <Typography>
                If members of BRC Census leadership receive reports of behavior
                that violates any of the standards listed above, they may reach
                out to the parties involved in an attempt to learn more about
                the situation. Members of BRC Census leadership will, at all
                times, do their best to be fair and to let all parties be heard.
                This process may include requests for mediated conversations
                between individuals and/or assistance from other departments
                within Burning Man. If a situation involved members of another
                Burning Man department, reports may be provided to other
                department managers so that the situation can be addressed
                appropriately.
              </Typography>
              <Typography>
                At the conclusion of these discussions and inquiries, verbal or
                written warnings may be administered to one or more BRC Census
                volunteers. In some situations, failure to abide by these
                standards will result in a volunteer&apos;s removal from the BRC
                Census team, with or without prior warning. It is also possible
                that no additional action will be taken.
              </Typography>
            </CardContent>
          </Card>
        </Box>
        <Box component="section" id="sign" sx={{ scrollMarginTop: 80 }}>
          <Typography component="h2" variant="h4" sx={{ mb: 2 }}>
            Acknowledgement
          </Typography>
          <Card>
            <CardContent>
              <FormControlLabel
                control={
                  <Checkbox
                    checked={isSignedChecked}
                    color="secondary"
                    onChange={() => setIsSignedChecked((prev) => !prev)}
                  />
                }
                label="I understand that by clicking the checkbox and Sign agreement button, I acknowledge that I have read this document, and will abide by these standards to the best of my abilities."
              />
            </CardContent>
            <CardActions
              sx={{
                justifyContent: "flex-end",
                pb: 2,
                pt: 0,
                pr: 2,
              }}
            >
              <Button
                disabled={isMutating}
                onClick={handleDecline}
                startIcon={
                  isDeclinedLoading ? (
                    <CircularProgress size="1rem" />
                  ) : (
                    <CloseIcon />
                  )
                }
                type="button"
                variant="outlined"
              >
                Decline agreement
              </Button>
              <Button
                disabled={isMutating || !isSignedChecked}
                onClick={handleSign}
                startIcon={
                  isSignedLoading ? (
                    <CircularProgress size="1rem" />
                  ) : (
                    <CheckIcon />
                  )
                }
                type="button"
                variant="contained"
              >
                Sign agreement
              </Button>
            </CardActions>
          </Card>
        </Box>
      </Container>
    </>
  );
};
