// Which message the Home page leads with (#784), from data the app already
// has. Pure, so it can be unit tested; /api/season supplies the data.
export type TSeason = "event" | "full" | "off" | "open" | "survey";

export interface ISeason {
  season: TSeason;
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
  if (season === "open" || season === "full") {
    if (nextShift) return yearOf(nextShift);
  }
  if (season === "survey" && eventEnd) return yearOf(eventEnd);
  // after this year's event, "off season" is about the next one
  if (season === "off" && eventEnd && today > eventEnd) {
    return Math.max(yearOf(eventEnd) + 1, yearOf(today));
  }
  return yearOf(eventStart ?? today);
};

export const getSeasonFor = (data: ISeasonData): ISeason => {
  const season = pickSeason(data);
  return {
    season,
    surveyLink: data.surveyLink,
    year: seasonYear(season, data),
  };
};
