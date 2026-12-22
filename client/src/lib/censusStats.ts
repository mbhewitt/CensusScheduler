// #968: published Census stats a volunteer can pick for their badge. Every
// quote is copied exactly from a report bundled with the app, and
// tests/unit/censusStats.test.ts fails if it is not in the cited page. Never
// paraphrase or add a number from memory: quote, and cite.
export interface ICensusStat {
  href: string;
  id: string;
  quote: string;
  report: string;
  year: number;
}

const HIGHLIGHTS = (year: number) => ({
  href: `/reports/archive/${year}/highlights.html`,
  report: `${year} Black Rock City Census, Highlights`,
  year,
});

export const CENSUS_STATS: ICensusStat[] = [
  {
    ...HIGHLIGHTS(2019),
    id: "2019-spending",
    quote:
      "The median spending on Black Rock City participation has increased 27% since 2014 from $1300 to $1650 in 2019.",
  },
  {
    ...HIGHLIGHTS(2019),
    id: "2019-under-30",
    quote:
      "In 2013, we estimated 34.2% of the population to be under 30, and in 2019 our estimate has dropped to just 20.0%.",
  },
  {
    ...HIGHLIGHTS(2019),
    id: "2019-youngest",
    quote:
      "The number of participants in the 0-19 years old range more than halved from 0.8% in 2018 to 0.3% in 2019.",
  },
  {
    ...HIGHLIGHTS(2019),
    id: "2019-djs",
    quote:
      "just 8.3% of burners are DJs and about 3/4 of the DJs perform at the event.",
  },
  {
    ...HIGHLIGHTS(2018),
    id: "2018-virgins",
    quote: "In 2018, the percentage of virgins dropped to 31.7% (+/- 1.2%).",
  },
  {
    ...HIGHLIGHTS(2018),
    id: "2018-median-age",
    quote:
      "The median age was 35 in 2018, an increase from 33 (in 2013 and 2015) and 34 (in 2014, 2016, and 2017).",
  },
  {
    href: "/reports/2025/intro.html",
    id: "2025-sample",
    quote:
      "The random sample is designed with a goal of surveying 5% to 10% of the population",
    report: "Black Rock City Census 2025 Population Report, Introduction",
    year: 2025,
  },
];

export const censusStat = (id: null | string | undefined) =>
  CENSUS_STATS.find((s) => s.id === id);

// what "copy to my status" copies; fits Discord's 128-character status
export const statStatus = (s: ICensusStat) => `${s.quote} (Census ${s.year})`;
