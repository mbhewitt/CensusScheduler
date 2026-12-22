import type { Part } from "./databeast";

// DataBeast walk-through (#959): what it is, what is where, and how to board
// and ride safely. Every line is from the 2026 DataBeast Driver course or the
// Gate Sampling Shift Lead Guide. Pure: the page plays it, the API checks
// completion with it.

const DRIVER = "DataBeast Driver course";
const GATE = "Gate Sampling Shift Lead Guide";

export const PARTS: {
  name: string;
  part: Part;
  seen: string; // what is drawn there
  text: string;
}[] = [
  {
    part: "cab",
    name: "Cab",
    seen: "The cab at the front",
    text: "The driver rides here, with a Sampling Shift Lead or Census Lab Host who navigates, watches for pedestrians, bikes and vehicles, and works the drivers' radio. Seat belts are required for the driver and the passenger.",
  },
  {
    part: "deck",
    name: "Deck",
    seen: "The shaded deck on top",
    text: "Shift Leads get everyone settled aboard; the DataBeast holds about 30 people comfortably. Feet, hands and belongings stay inside its shelter, with nothing trailing outside.",
  },
  {
    part: "ladder",
    name: "Ladder",
    seen: "The ladder at the back",
    text: "How people get up and down, with the driver's help. A winch raises and lowers it. It is stowed up and closed before the DataBeast moves.",
  },
  {
    part: "battery",
    name: "Winch battery",
    seen: "Batteries on the top deck",
    text: "A 12 volt battery on the top deck runs the ladder winch, and there should be a spare.",
  },
  {
    part: "water",
    name: "Water",
    seen: "The water container",
    text: "Water for the team. The driver makes sure volunteers can get to it. If it is low it is refilled at Commissary or Census Lab.",
  },
  {
    part: "door",
    name: "Door",
    seen: "The side door",
    text: "Doors and windows are secured before driving, and the door is closed while the team is at its meal.",
  },
  {
    part: "cable",
    name: "Charging cord",
    seen: "The charging cable and its post",
    text: "The DataBeast charges at Census Lab from the cable labelled Electric cord. It is unplugged before driving and plugged back in at the end of the shift.",
  },
];

export type TourItem = {
  cite: string;
  id: string;
  stage: "Look around" | "Guided" | "On your own";
  topic: string;
} & (
  | { kind: "look" }
  | {
      ask: string;
      choices: { ok?: boolean; text: string }[];
      kind: "pick";
      why: string;
    }
  | { answer: Part; ask: string; kind: "tap"; options: Part[]; why: string }
);

export const TOUR: TourItem[] = [
  {
    id: "look",
    kind: "look",
    stage: "Look around",
    topic: "What is where",
    cite: DRIVER,
  },
  {
    id: "use",
    kind: "pick",
    stage: "Guided",
    topic: "What the DataBeast is for",
    ask: "You signed up for a Gate sampling shift. What is the DataBeast's part in it?",
    choices: [
      {
        text: "It takes the whole team out to Gate Road and back, together",
        ok: true,
      },
      { text: "It picks up whoever is running late from their camp" },
      { text: "It carries the forms while volunteers make their own way" },
    ],
    why: "Census transport takes Random Samplers and Traffic Tamers to and from Gate Road as one team. It also takes Lab Hosts to pop-ups and art tours. Don't get yourself there separately.",
    cite: `${DRIVER}; Random Sampling Guide: Preparing for Your Shift`,
  },
  {
    id: "up",
    kind: "tap",
    stage: "Guided",
    topic: "Getting on and off",
    ask: "Tap how you get up and down.",
    answer: "ladder",
    options: ["cab", "ladder", "door", "water"],
    why: "The ladder at the back. The driver helps volunteers up and down it.",
    cite: DRIVER,
  },
  {
    id: "navigator",
    kind: "tap",
    stage: "Guided",
    topic: "Who rides where",
    ask: "Tap where the Shift Lead or Lab Host who helps the driver navigate rides.",
    answer: "cab",
    options: ["deck", "cab", "door", "ladder"],
    why: "In the cab, as navigator and spotter, with a seat belt on.",
    cite: DRIVER,
  },
  {
    id: "count",
    kind: "pick",
    stage: "On your own",
    topic: "Headcount",
    ask: "Everyone has climbed aboard at Census Lab. What do the Shift Leads do before it pulls away?",
    choices: [
      { text: "A headcount, so no one is left behind", ok: true },
      { text: "Hand out the completed forms" },
      { text: "Let the last arrivals catch up on the road" },
    ],
    why: "Shift Leads count everyone, driver included, after boarding and again before leaving each stop.",
    cite: `${GATE}: Beginning Your Shift, Visiting the Commissary`,
  },
  {
    id: "inside",
    kind: "pick",
    stage: "On your own",
    topic: "Riding",
    ask: "You are aboard with your bag. Where do your bag, your feet and your hands go?",
    choices: [
      { text: "All inside the shelter, with nothing trailing", ok: true },
      { text: "Feet up over the side rail, bag beside you" },
      { text: "Bag hung on the outside, where it is easy to grab" },
    ],
    why: "Feet, hands and personal items stay safely within the DataBeast's shelter. Anything trailing outside could cause a safety hazard.",
    cite: `${GATE}: Beginning Your Shift`,
  },
  {
    id: "off",
    kind: "pick",
    stage: "On your own",
    topic: "Getting off early",
    ask: "On the way back the DataBeast passes near your camp, and you are allowed to get off. When do you move?",
    choices: [
      { text: "After it has stopped completely and the ladder is down", ok: true },
      { text: "As soon as it slows to walking pace" },
      { text: "When it is nearly stopped and you can reach the ground" },
    ],
    why: "A complete stop and a lowered ladder come first, every time.",
    cite: `${DRIVER}: Driving Routes`,
  },
  {
    id: "detour",
    kind: "pick",
    stage: "On your own",
    topic: "Detours",
    ask: "On a sampling run, someone asks the driver to swing past a camp for a forgotten item. What happens?",
    choices: [
      { text: "The Shift Leads decide, and detours are best avoided", ok: true },
      { text: "The driver goes if it is more or less on the way" },
      { text: "The team votes on it" },
    ],
    why: "Drivers avoid being talked into detours to drop off or pick up people or things: they take longer than they sound. The Shift Leads make the call.",
    cite: `${DRIVER}: Driving Routes`,
  },
];

export const TOUR_IDS = TOUR.map((i) => i.id);
