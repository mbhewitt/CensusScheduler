// #969 / #841: teach-back of the Random Sampling script. The words are the
// Basic Sampler's Script from the 2026 Random Sampling guide. The Airport
// version drops "put your vehicle in PARK" and the headcount, as the course's
// "Sampler Script" page says.

export type Site = "airport" | "gate";
export const isSite = (s: unknown): s is Site =>
  s === "airport" || s === "gate";

export interface ScriptLine {
  action?: boolean; // something you do, not say
  cue: string; // what "key words only" shows
  id: string;
  only?: Site;
  text: string;
}

export const SCRIPT: ScriptLine[] = [
  {
    cue: "Welcome home · PARK",
    id: "hello",
    only: "gate",
    text: "Hello, welcome home! Please put your vehicle in PARK.",
  },
  {
    cue: "Welcome home",
    id: "hello",
    only: "airport",
    text: "Hello, welcome home!",
  },
  {
    cue: "Census · randomly selected · CONFIDENTIAL",
    id: "census",
    text: "We are the Black Rock City Census. Your vehicle has been randomly selected to participate in our confidential survey. Isn't that exciting?",
  },
  {
    cue: "VOLUNTARY · may skip · nothing identifying · willing?",
    id: "consent",
    text: "Participation is voluntary, and you may choose to skip any question you do not want to answer. No identifying information will be collected. Are you willing to participate?",
  },
  {
    cue: "How many?",
    id: "count",
    only: "gate",
    text: "How many of you are in the car?",
  },
  {
    action: true,
    cue: "Forms and pencils",
    id: "hand",
    text: "Hand them the forms and pencils",
  },
  {
    cue: "Front and back · year of birth · why it matters",
    id: "fill",
    text: "Please fill out this questionnaire front and back, starting with the question “what is the year of your birth.” Your participation is crucial to creating an accurate description of the people who attend Burning Man.",
  },
  {
    action: true,
    cue: "Collect · stickers and data cards",
    id: "collect",
    text: "Collect forms and pencils, then hand them stickers and data cards",
  },
  {
    cue: "Thank you · online after the burn · Greeters",
    id: "bye",
    text: "Thank you, but this is just the beginning! Please go online after the burn to complete the full Census Survey. This sticker will remind you. The Greeters are next. Have a great Burn!",
  },
];

export interface Point {
  id: string;
  key?: boolean; // the course: these words MUST be included
  label: string;
  line: string; // ScriptLine id
  only?: Site;
}

export const POINTS: Point[] = [
  { id: "welcome", label: "Welcomed them home", line: "hello" },
  {
    id: "park",
    key: true,
    label: "Asked them to put the vehicle in PARK",
    line: "hello",
    only: "gate",
  },
  {
    id: "who",
    label: "Said we are the Black Rock City Census",
    line: "census",
  },
  { id: "random", label: "Said they were randomly selected", line: "census" },
  {
    id: "confidential",
    key: true,
    label: "Said the word CONFIDENTIAL",
    line: "census",
  },
  {
    id: "voluntary",
    key: true,
    label: "Said the word VOLUNTARY",
    line: "consent",
  },
  { id: "skip", label: "Said they may skip any question", line: "consent" },
  {
    id: "anonymous",
    label: "Said no identifying information is collected",
    line: "consent",
  },
  {
    id: "willing",
    label: "Asked if they are willing to participate",
    line: "consent",
  },
  {
    id: "count",
    label: "Asked how many are in the car",
    line: "count",
    only: "gate",
  },
  {
    id: "forms",
    label: "Handed out forms and pencils",
    line: "hand",
  },
  {
    id: "birth",
    label: "Said front and back, starting with year of birth",
    line: "fill",
  },
  {
    id: "stickers",
    label: "Collected them and gave stickers and data cards",
    line: "collect",
  },
  {
    id: "online",
    label: "Thanked them and asked them to go online after the burn",
    line: "bye",
  },
  { id: "greeters", label: "Said the Greeters are next", line: "bye" },
];

const forSite =
  (site: Site) =>
  (x: { only?: Site }): boolean =>
    !x.only || x.only === site;
export const linesFor = (site: Site) => SCRIPT.filter(forSite(site));
export const pointsFor = (site: Site) => POINTS.filter(forSite(site));
export const missedPoints = (site: Site, said: readonly unknown[]) =>
  pointsFor(site).filter((p) => !said.includes(p.id));
