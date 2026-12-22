"use client";

import useSWR from "swr";

import { EditableContent } from "@/components/content/EditableContent";
import { ShareButton } from "@/components/general/ShareButton";
import type { ISeason, TSeason } from "@/lib/season";
import { fetcherGet } from "@/utils/fetcher";

// Built-in copy per season (#784), each editable in place. {year} and {survey}
// (the survey link from Shared text) are filled in on screen. "off" keeps the
// old headline slug, so a published headline still shows out of season.
const COPY: Record<TSeason, string> = {
  event: `<h2>The {year} Black Rock City Census is happening now.</h2><p>Check <a href="/shifts">the shift list</a> for open spots, or come visit the Census Lab.</p>`,
  full: `<h2>All {year} Black Rock City Census volunteer shifts are filled.</h2><p>Spots open up when plans change, so check <a href="/shifts">the shift list</a> again.</p>`,
  off: "<h2>{year} Black Rock City Census volunteer shifts will be released in June.</h2>",
  open: `<h2>{year} Black Rock City Census volunteer shifts are open.</h2><p><a href="/shifts">See the shifts and sign up</a>.</p>`,
  survey: `<h2>The {year} Census is counted — thank you.</h2><p>Shift signups are closed for {year}. The one thing still open is the survey — it&#39;s how the sampling data we collected on playa becomes an actual picture of Black Rock City.</p><p><a href="{survey}">Take the survey</a> · <a href="/census-survey-reminders">Set yourself a reminder</a></p>`,
};

export const SeasonBanner = () => {
  const { data } = useSWR<ISeason>("/api/season", fetcherGet);
  if (!data) return null;
  const { season, surveyLink, year } = data;

  return (
    <>
      <EditableContent
        fallbackHtml={COPY[season]}
        key={season}
        slug={season === "off" ? "home.headline" : `home.season.${season}`}
        vars={{ survey: surveyLink, year: String(year) }}
      />
      {season === "survey" && (
        <ShareButton
          label="Share the survey"
          path={surveyLink}
          size="small"
          text="Help count Black Rock City: take the Census survey."
          title="Black Rock City Census survey"
          variant="outlined"
        />
      )}
    </>
  );
};
