"use client";

import { Box } from "@mui/material";
import useSWR from "swr";

import { EditableContent } from "@/components/content/EditableContent";
import { ContentHtml } from "@/components/general/FormattedText";
import type { IHelpPage, IHelpSection } from "@/components/help/helpContent";
import { fetcherGet } from "@/utils/fetcher";

const esc = (t: string) =>
  t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const slugify = (t: string) =>
  t
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
// The built-in help text as HTML: the starting point for the editor (#795).
const sectionHtml = ({ heading, intro, items }: IHelpSection) =>
  `<h3>${esc(heading)}</h3>${intro ? `<p>${esc(intro)}</p>` : ""}${items
    .map(
      ({ name, text }) => `<p><strong>${esc(name)}</strong>: ${esc(text)}</p>`
    )
    .join("")}`;

// One page's help, each section its own editable copy. `editable` off shows
// the published text without the editor's buttons (the closed parts of the
// manual, so an editor's browser does not ask for every section's history).
export const HelpSections = ({
  editable = true,
  help,
}: {
  editable?: boolean;
  help: IHelpPage;
}) => {
  const { data } = useSWR<Record<string, { html: string }>>(
    "/api/content",
    fetcherGet
  );

  return help.sections.map((section) => {
    const slug = `help.${slugify(help.title)}.${slugify(section.heading)}`;
    return (
      <Box key={section.heading} sx={{ mb: 2 }}>
        {editable ? (
          <EditableContent fallbackHtml={sectionHtml(section)} slug={slug} />
        ) : (
          <ContentHtml html={data?.[slug]?.html ?? sectionHtml(section)} />
        )}
      </Box>
    );
  });
};
