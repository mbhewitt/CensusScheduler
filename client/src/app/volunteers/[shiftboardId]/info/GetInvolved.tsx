import { Link as LinkIcon, LinkOff as LinkOffIcon } from "@mui/icons-material";
import {
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  FormControlLabel,
  FormHelperText,
  Stack,
  Typography,
} from "@mui/material";

import { EditableContent } from "@/components/content/EditableContent";
import { OfflineLink } from "@/components/general/OfflineLink";
import type { IResVolunteerInfo } from "@/components/types/volunteer-info";
import { useIsOnPlaya } from "@/hooks/useIsOnPlaya";
import type { TMailingList } from "@/lib/mailingLists";

// "Optional: Get more involved with Census" sidebar on the account/info page.
// These are optional, open-ended ways to stay connected.
// Mew 2026-12-31: the two Google lists are checkboxes (etl/list_optins.py makes
// the real lists match), and connecting Discord sits with the server invite.
// Discord is a checklist item too.
//
// #643: these links are dead on the offline on-playa tablets. Rather than
// hide the section there (its previous behavior), OfflineLink turns each into
// an "email this to me" action so volunteers can follow up from home. The
// checkboxes and the Discord sign-in need the internet, so tablets keep links.

interface IGetInvolvedItem {
  key: string; // its description is editable copy "involved.<key>" (#795)
  title: string;
  description: string;
  linkLabel: string;
  href: string;
  list?: { key: TMailingList; label: string };
}

interface IGetInvolvedProps {
  email: string;
  isDiscordLinked: boolean | undefined; // undefined = not loaded yet
  isSelfView: boolean;
  mailingLists: IResVolunteerInfo["mailingLists"];
  onDiscordDisconnect: () => void;
  onListChange: (list: TMailingList, wants: boolean) => void;
}

export const DISCORD_INVITE = "https://discord.gg/BAzSsh4P9g";

// Order per Chipper 2026-07-05: Hive first, Discord last.
const ITEMS: IGetInvolvedItem[] = [
  {
    key: "hive",
    title: "Explore the Census Community on Hive",
    description:
      "The Census community on Burning Man Hive is a great place to dive into the BRC Census pool. Volunteer training is conducted on Hive, and there’s tonnes to learn about our various volunteer opportunities while you’re there. Log in using your Burner Profile ID and password.",
    linkLabel: "Visit the Census Community on Hive",
    href: "https://hive.burningman.org/spaces/14264554",
  },
  {
    key: "datanerds",
    title: "Sign up as a DataNerd",
    description:
      "Want to get nerdy with us to crunch some data? Sign up for our Data Nerds Google Group to be a part of our data analysis efforts. No experience necessary to join.",
    linkLabel: "Learn more",
    href: "https://groups.google.com/a/burningman.org/g/censusdatanerds",
    list: { key: "datanerds", label: "Join the Data Nerds mailing list" },
  },
  {
    key: "yearround",
    title: "Volunteer year-round",
    description:
      "If you’d like to learn more about what we do and take part in the discussions that guide Census and propel us forward on our mission, you’re very welcome to join our year-round Google Groups mailing list.",
    linkLabel: "Learn more",
    href: "https://groups.google.com/a/burningman.org/g/censusyearround",
    list: { key: "yearround", label: "Join the year-round mailing list" },
  },
  {
    key: "discord",
    title: "Join the Census Discord",
    description:
      "Connect with the Census community to see what we’re up to all year long.",
    linkLabel: "Join the Census server",
    href: DISCORD_INVITE,
  },
];

const listStatus = (email: string, onList: boolean, wants: boolean) => {
  if (!email) return "There is no email on this account yet.";
  if (wants && onList) return `On the list: ${email}`;
  if (wants) return `Adding ${email}. This takes a few minutes.`;
  if (onList) return `Taking ${email} off. This takes a few minutes.`;
  return `Uses your account email, ${email}`;
};

// Discord's own sign-in proves the account is theirs, so the Census helpers
// there can recognize them. Self connects; self or an admin disconnects.
// Needs the internet, so callers leave it out on tablets.
export const DiscordConnect = ({
  isDiscordLinked,
  isSelfView,
  onDiscordDisconnect,
}: Pick<
  IGetInvolvedProps,
  "isDiscordLinked" | "isSelfView" | "onDiscordDisconnect"
>) => (
  <>
    {isDiscordLinked && (
      <Box sx={{ mt: 1 }}>
        <Typography variant="body2">Discord account connected.</Typography>
        <Button
          onClick={onDiscordDisconnect}
          size="small"
          startIcon={<LinkOffIcon />}
          type="button"
        >
          Disconnect Discord
        </Button>
      </Box>
    )}
    {isSelfView && isDiscordLinked === false && (
      <Box sx={{ mt: 1 }}>
        <Typography sx={{ mb: 1 }} variant="body2">
          Already on the server? Connect your account so Census can recognize
          you there.
        </Typography>
        <Button
          href="/api/auth/discord"
          size="small"
          startIcon={<LinkIcon />}
          variant="outlined"
        >
          Connect my Discord account
        </Button>
      </Box>
    )}
  </>
);

export const GetInvolved = ({
  email,
  isDiscordLinked,
  isSelfView,
  mailingLists,
  onDiscordDisconnect,
  onListChange,
}: IGetInvolvedProps) => {
  const isOffPlaya = useIsOnPlaya() === false;

  const renderList = ({ key, label }: { key: TMailingList; label: string }) => {
    const { onList = false, wants = false } = mailingLists[key] ?? {};
    return (
      <Box>
        <FormControlLabel
          control={
            <Checkbox
              checked={wants}
              // your own choice only; the API refuses anyone else
              disabled={!isSelfView || !email}
              onChange={(e) => onListChange(key, e.target.checked)}
              slotProps={{ input: { "aria-describedby": `list-${key}` } }}
            />
          }
          label={label}
        />
        <FormHelperText
          id={`list-${key}`}
          sx={{ mt: 0, overflowWrap: "anywhere" }}
        >
          {listStatus(email, onList, wants)}
        </FormHelperText>
      </Box>
    );
  };

  return (
    <Card sx={{ position: { md: "sticky" }, top: { md: 16 } }}>
      <CardContent>
        <Typography
          component="h2"
          variant="overline"
          sx={{ color: "text.secondary", fontWeight: 700, lineHeight: 1.4 }}
        >
          Get more involved with Census
        </Typography>
        <Typography
          color="text.secondary"
          component="div"
          sx={{ mb: 2 }}
          variant="body2"
        >
          <EditableContent
            fallbackHtml="<p>Ways to stay connected with Census year-round.</p>"
            slug="involved.intro"
          />
        </Typography>

        <Stack spacing={2}>
          {ITEMS.map((item) => (
            <Box key={item.href}>
              <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                {item.title}
              </Typography>
              <Typography
                color="text.secondary"
                component="div"
                sx={{ mb: 0.5 }}
                variant="body2"
              >
                <EditableContent
                  fallbackHtml={`<p>${item.description}</p>`}
                  slug={`involved.${item.key}`}
                />
              </Typography>
              {item.list && isOffPlaya ? (
                renderList(item.list)
              ) : (
                <OfflineLink
                  asMuiLink
                  href={item.href}
                  label={item.linkLabel}
                  sx={{
                    alignItems: "center",
                    display: "inline-flex",
                    gap: 0.5,
                  }}
                />
              )}
              {item.key === "discord" && isOffPlaya && (
                <DiscordConnect
                  isDiscordLinked={isDiscordLinked}
                  isSelfView={isSelfView}
                  onDiscordDisconnect={onDiscordDisconnect}
                />
              )}
            </Box>
          ))}
        </Stack>
      </CardContent>
    </Card>
  );
};
