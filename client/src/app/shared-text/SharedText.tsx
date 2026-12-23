"use client";

import { Box, Card, CardContent, Container, Typography } from "@mui/material";
import { useContext } from "react";
import useSWR from "swr";

import { EditableContent } from "@/components/content/EditableContent";
import { Hero } from "@/components/layout/Hero";
import { FACTS } from "@/lib/facts";
import {
  CHECKLISTS,
  checklistHtml,
  checklistSlug,
} from "@/lib/sheetChecklists";
import {
  checklistKey,
  sectionsHtml,
  SHIFT_CHECKLISTS,
  shiftChecklistSlug,
} from "@/lib/shiftChecklists";
import type { IResShiftCategoryItem } from "@/components/types/shifts/categories";
import { DeveloperModeContext } from "@/state/developer-mode/context";
import { SessionContext } from "@/state/session/context";
import { checkIsSuperAdmin } from "@/utils/checkIsRoleExist";
import { fetcherGet } from "@/utils/fetcher";

// #745: the lists ticked in the app, plus an empty one for every other shift
// category so a list can be started there (the categories API is admin only)
const ShiftChecklistsCard = () => {
  const {
    developerModeState: { accountType },
  } = useContext(DeveloperModeContext);
  const {
    sessionState: {
      user: { roleList },
    },
  } = useContext(SessionContext);
  const { data: categories } = useSWR<IResShiftCategoryItem[]>(
    checkIsSuperAdmin(accountType, roleList) ? "/api/shifts/categories" : null,
    fetcherGet
  );
  const lists = [
    ...Object.entries(SHIFT_CHECKLISTS).map(([key, { label, sections }]) => ({
      html: sectionsHtml(sections),
      key,
      label,
    })),
    ...(categories ?? [])
      .map(({ name }) => ({ html: "", key: checklistKey(name), label: name }))
      .filter(({ key }) => key && !SHIFT_CHECKLISTS[key]),
  ];

  return (
    <Card sx={{ mb: 2 }}>
      <CardContent>
        <Typography component="h2" sx={{ mb: 1 }} variant="h6">
          Shift checklists
        </Typography>
        <Typography color="text.secondary" sx={{ mb: 2 }} variant="body2">
          Ticked in the app by shift leads. A heading starts a phase and each
          bullet is one step. A reworded step starts unticked. The Driver list
          shows on every shift with a driver.
        </Typography>
        {lists.map(({ html, key, label }) => (
          <Box component="details" data-testid={`checklist-${key}`} key={key}>
            <Box component="summary" sx={{ cursor: "pointer", py: 1.5 }}>
              {label}
              {!html && " (no built-in list)"}
            </Box>
            <EditableContent
              fallbackHtml={html || "<p></p>"}
              slug={shiftChecklistSlug(key)}
            />
          </Box>
        ))}
      </CardContent>
    </Card>
  );
};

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
      <ShiftChecklistsCard />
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
