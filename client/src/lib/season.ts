// Which message the Home page leads with (#784), from data the app already
// has. Pure, so it can be unit tested; /api/season supplies the data.
export const SEASONS = ["off", "open", "full", "event", "survey"] as const;
export type TSeason = (typeof SEASONS)[number];

// op_content slug holding the editors' choice: a season, else automatic
export const SEASON_SETTING = "setting.home.season";

export interface ISeason {
  auto: TSeason; // what the data suggests
  chosen: TSeason | "auto"; // the editors' choice
  season: TSeason; // what Home shows
  surveyLink: string;
  year: number;
}

export interface ISeasonData {
  eventEnd: string | null; // YYYY-MM-DD: op_dates without Training
  eventStart: string | null;
  nextShift: string | null; // first upcoming released on-playa shift
  openPositions: number; // upcoming released positions with room
  surveyLink: string;
  today: string; // Pacific
}

// ponytail: no survey close date is stored, so "about two months after the
// event" stands in. Publishing the survey link empty ends the season early.
const SURVEY_DAYS = 60;

const yearOf = (date: string) => Number(date.slice(0, 4));

const pickSeason = ({
  eventEnd,
  eventStart,
  nextShift,
  openPositions,
  surveyLink,
  today,
}: ISeasonData): TSeason => {
  if (eventStart && eventEnd && today >= eventStart && today <= eventEnd) {
    return "event";
  }
  if (nextShift) return openPositions > 0 ? "open" : "full";
  const daysSince = eventEnd
    ? (Date.parse(today) - Date.parse(eventEnd)) / 86_400_000
    : 0;
  return surveyLink && daysSince > 0 && daysSince <= SURVEY_DAYS
    ? "survey"
    : "off";
};

const seasonYear = (season: TSeason, data: ISeasonData) => {
  const { eventEnd, eventStart, nextShift, today } = data;
  if (season === "survey" && eventEnd) return yearOf(eventEnd);
  if (season === "event") return yearOf(eventStart ?? today);
  if ((season === "open" || season === "full") && nextShift) {
    return yearOf(nextShift);
  }
  // otherwise the upcoming event: after this year's, that's the next one
  if (eventEnd && today > eventEnd) {
    return Math.max(yearOf(eventEnd) + 1, yearOf(today));
  }
  return yearOf(eventStart ?? today);
};

export const getSeasonFor = (data: ISeasonData, setting = ""): ISeason => {
  const auto = pickSeason(data);
  const chosen = SEASONS.find((s) => s === setting) ?? "auto";
  // a survey message needs a link to point at
  const season =
    chosen === "auto" || (chosen === "survey" && !data.surveyLink)
      ? auto
      : chosen;
  return {
    auto,
    chosen,
    season,
    surveyLink: data.surveyLink,
    year: seasonYear(season, data),
  };
};
