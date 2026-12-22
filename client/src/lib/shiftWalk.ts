// #969: one Gate Road Random Sampling shift, walked stop by stop, with one
// decision at each. Every rule comes from the 2026 guides or the Random
// Sampling course. Client-safe, no deps.

export interface Stop {
  cite: string;
  // that stop's own practice game; linked only once it is in PRACTICE_GAMES
  games?: { href: string; name: string }[];
  id: string;
  // the right option is the one with no `why`
  options: { text: string; why?: string }[];
  place: string;
  rule: string;
  story: string;
  title: string;
}

const BAGS = { href: "/training/sampling-bag", name: "bag check" };
const END = { href: "/training/end-of-shift", name: "end of shift" };
const SAFETY = { href: "/training/safety-scene", name: "lane safety" };
const ORDER = { href: "/training/shift-timeline", name: "shift timeline" };
const SAMPLING = { href: "/training/sampling-game", name: "sampling" };
const TAMER = { href: "/training/traffic-tamer", name: "traffic taming" };

export const STOPS: Stop[] = [
  {
    cite: "Random Sampling Guide, Basic Shift Logistics; course, Shift Timeline",
    id: "arrive",
    options: [
      {
        text: "2:00 pm on the dot; the Shift Lead already has your name",
        why: "The team meets 10 minutes before the start time, and you check in when you get there.",
      },
      { text: "1:50 pm, and check in with a Shift Lead on the tablet" },
      {
        text: "Skip Census Lab and meet the team at the sampling point",
        why: "Everyone travels together from Census Lab. Don't get there by yourself.",
      },
    ],
    place: "Census Lab, 6:30 and A",
    rule: "Meet at Census Lab 10 minutes before the start and check in with a Shift Lead on the tablet, so your shift is on record.",
    story: "Your shift starts at 2:00 pm. When do you get to Census Lab?",
    title: "Check in",
  },
  {
    cite: "Random Sampling Guide, What to Bring",
    id: "coat",
    options: [
      { text: "Borrow a loaner coat at Census Lab" },
      {
        text: "Go without: your volunteer badge is enough",
        why: "The white lab coat with a Census patch is what shows you are part of the team.",
      },
      {
        text: "Wear any white shirt instead",
        why: "The uniform is a white lab coat with a Census patch.",
      },
    ],
    place: "Census Lab",
    rule: "The uniform is a white lab coat with a Census patch, and Census Lab has loaners. Bring your badge, water, goggles, a dust mask and closed-toed shoes too.",
    story: "Your own lab coat is not with you.",
    title: "Lab coat",
  },
  {
    cite: "Gate Sampling Shift Lead Guide, Beginning Your Shift",
    id: "board",
    options: [
      {
        text: "Feet hanging over the side to catch the breeze",
        why: "Feet, hands and personal items stay inside the DataBeast.",
      },
      {
        text: "Bag hooked on the outside rail to make room",
        why: "Nothing should trail outside the DataBeast: it can cause a safety hazard.",
      },
      { text: "You, your feet and your bag all inside the DataBeast" },
    ],
    place: "Outside Census Lab",
    rule: "Feet, hands and personal items stay inside the DataBeast, and nothing trails outside. A Shift Lead does a headcount before it moves.",
    story: "A Shift Lead calls load up. How do you ride?",
    title: "Board the DataBeast",
  },
  {
    cite: "Random Sampling Guide, Basic Shift Logistics",
    id: "to-commissary",
    options: [
      {
        text: "Hop off at the corner and catch up at the sampling point",
        why: "Don't leave or travel separately: the team stays together for the whole shift.",
      },
      { text: "Stay on board with the team" },
      {
        text: "Ask the driver to detour to your camp",
        why: "The DataBeast takes the whole team to the shift's stops. Tell a Shift Lead if something is missing.",
      },
    ],
    place: "On the way to Commissary",
    rule: "Everyone travels together in the Census vehicle and stays together for the whole shift.",
    story:
      "Today's shift starts with a meal. The DataBeast passes near your camp, where you left your sunglasses. What do you do?",
    title: "Drive to Commissary",
  },
  {
    cite: "Gate Sampling Shift Lead Guide, Visiting the Commissary",
    id: "wash",
    options: [
      {
        text: "Straight to the food line before it gets long",
        why: "Hands first: everyone goes through the handwashing station.",
      },
      {
        text: "Claim a table, then think about the rest",
        why: "Wash your hands and get scanned in first; the team sits together after getting food.",
      },
      { text: "Wash your hands at the station, then get scanned in" },
    ],
    place: "Commissary, 5:30 between E and G",
    rule: "Wash your hands, get scanned in, get your meal, then sit with your team.",
    story: "You are off the DataBeast at the Commissary. What is first?",
    title: "Handwashing",
  },
  {
    cite: "Random Sampling course, Shift Timeline",
    id: "food",
    options: [
      {
        text: "Take it off and tie it round your waist",
        why: "Keep it on during the meal, so your Shift Leads can find you.",
      },
      { text: "Keep it on, buttoned if that is what covers you" },
      {
        text: "Leave it on the DataBeast until you have eaten",
        why: "Keep it on during the meal: it shows you are with Census.",
      },
    ],
    place: "Commissary food line",
    rule: "Keep your lab coat on during the meal. Nevada law: no nudity in the Commissary, and nipples covered whatever your gender. Buttoning your coat does it.",
    story: "It is hot in the food line. What about your lab coat?",
    title: "Getting food",
  },
  {
    cite: "Gate Sampling Shift Lead Guide, Visiting the Commissary; course, Closing the Shift",
    id: "sit",
    options: [
      { text: "Sit with your team and be outside when the meal time ends" },
      {
        text: "Eat with your friend and meet the DataBeast at the sampling point",
        why: "The team leaves the Commissary together. Stay with them.",
      },
      {
        text: "Slip off with your friend; the team has enough people",
        why: "Never leave without telling a Shift Lead: people would be looking for you.",
      },
    ],
    place: "Commissary tables",
    rule: "Sit with your team and be at the shaded area outside the exit when the meal time ends. If you must leave, tell a Shift Lead.",
    story: "A friend from another camp waves you over to their table.",
    title: "Sit with Census",
  },
  {
    cite: "Gate Sampling Shift Lead Guide, Traveling to the Sampling Point",
    id: "to-gate",
    options: [
      {
        text: "That it is quick and that there are stickers",
        why: "Stickers are nice, but people need to know the survey is confidential and voluntary.",
      },
      { text: "That it is confidential and voluntary" },
      {
        text: "That it is official and required",
        why: "Taking part is strictly voluntary. Never suggest it is required.",
      },
    ],
    place: "On the way to Gate Road",
    rule: "Practice the script on the way. The two points to stress are that the survey is confidential and voluntary.",
    story:
      "Back on board, your partner asks to practice the script. Which two points must your greeting not leave out?",
    title: "Drive to the sampling point",
  },
  {
    cite: "Random Sampling Guide, Keeping the Count; course, Your Sample Team and Materials",
    games: [TAMER, SAFETY],
    id: "teams",
    options: [
      {
        text: "Move to lane 2 and keep the same clicker going",
        why: "Only a Shift Lead changes your lane. Your clicker is the count for lane 4.",
      },
      {
        text: "Split up, so you each cover one lane",
        why: "Samplers work in pairs, one team to a lane.",
      },
      { text: "Stay in lane 4 unless a Shift Lead moves you" },
    ],
    place: "Gate Road",
    rule: "Samplers work in pairs, each pair in a numbered lane, with Traffic Tamers further down. A Shift Lead may change your lane; don't change it yourself.",
    story:
      "You and your partner are given lane 4. Later, lane 2 looks much busier. What do you do?",
    title: "Teams of two",
  },
  {
    cite: "Random Sampling course, Your Sample Team and Materials",
    games: [BAGS],
    id: "bags",
    options: [
      {
        text: "The two bags on top of the pile",
        why: "Bags are marked by lane. Take the ones for yours.",
      },
      { text: "4a and 4b" },
      {
        text: "4a only: one bag is enough for a team",
        why: "Each team of two gets bags, plural, marked with its lane number: 4a and 4b.",
      },
    ],
    place: "Beside the DataBeast",
    rule: "Your team's bags carry your lane number, like 2a and 2b. Look through them and test the clicker; tell a Shift Lead if anything is missing or broken.",
    story:
      "The sampling bags are laid out. Your team has lane 4. Which do you take?",
    title: "Check the bags",
  },
  {
    cite: "Random Sampling Guide, Keeping the Count",
    games: [SAMPLING],
    id: "sample",
    options: [
      { text: "Stop it: 6 is a multiple of 3" },
      {
        text: "Wave it on and stop the next one",
        why: "The vehicle that makes the clicker a multiple of the interval is the one sampled, not the one after.",
      },
      {
        text: "Zero the clicker and start counting again",
        why: "The count runs for the whole shift. Don't zero it.",
      },
    ],
    place: "Your lane",
    rule: "Stop the vehicles whose clicker number is a multiple of the interval: with an interval of 3, that is 3, 6, 9 and so on.",
    story:
      "Your interval is 3. A car rolls up and your clicker now reads 6. What do you do?",
    title: "Sampling",
  },
  {
    cite: "Random Sampling Guide, Closing the Shift",
    games: [END],
    id: "clicker",
    options: [
      {
        text: "Zero it, so it is ready for the next team",
        why: "The final number is not recorded yet. Zeroing it loses the count.",
      },
      {
        text: "Put it away and report the number from memory later",
        why: "Report the number now, with the clicker still showing it.",
      },
      { text: "Tell a Shift Lead the number and leave it showing" },
    ],
    place: "Your lane, end of sampling",
    rule: "Don't zero your clicker. Report the final number to your Shift Leads and hand the clicker back still showing it.",
    story:
      "A Shift Lead says the shift is about to end. Your clicker reads 247. What do you do with it?",
    title: "Report your clicker number",
  },
  {
    cite: "Random Sampling course, Closing the Shift",
    games: [END],
    id: "forms",
    options: [
      {
        text: "One loose pile: Data Entry can sort them",
        why: "Sort them before you hand them in, and keep each vehicle's forms together.",
      },
      { text: "6 (1 of 2), 6 (2 of 2), then 9, each car folded together" },
      {
        text: "All the adults first, then the children, in one folded bundle",
        why: "Order goes by clicker number, and only one vehicle's forms are folded together.",
      },
    ],
    place: "Back at the DataBeast",
    rule: "Put forms in order by clicker number, then 1 of 2, 2 of 2, and fold the forms from one vehicle in half together.",
    story:
      "Clicker 6 was a car with two people, clicker 9 a car with one. How do the forms go to your Shift Lead?",
    title: "Order your forms",
  },
  {
    cite: "Random Sampling Guide, Closing the Shift",
    games: [ORDER],
    id: "pack",
    options: [
      {
        text: "Get on board quickly; the next team will tidy up",
        why: "Leave no trace: check your own spot before you go.",
      },
      {
        text: "Keep a few blank forms and pencils for next time",
        why: "Everything goes back to the Shift Leads: surveys, materials and clicker.",
      },
      { text: "Check your spot for MOOP and hand everything to a Shift Lead" },
    ],
    place: "Gate Road",
    rule: "Look around for MOOP (matter out of place), then give the Shift Leads all surveys, materials and your clicker. Check your coat pockets as well as your bag.",
    story: "Time to get back on the DataBeast. What happens before you board?",
    title: "Leave no trace",
  },
  {
    cite: "Random Sampling course, Closing the Shift",
    id: "home",
    options: [
      { text: "Return the coat with its pockets emptied of Census things" },
      {
        text: "Wear it home and bring it to your next shift",
        why: "A borrowed coat goes back when the shift ends.",
      },
      {
        text: "Leave it on a seat in the DataBeast",
        why: "Return it yourself, with the pockets checked.",
      },
    ],
    place: "Drive back to Census Lab",
    rule: "Every shift ends at Census Lab. Return a borrowed coat, leave no Census materials in your pockets and take your own things with you.",
    story:
      "The DataBeast pulls up at Census Lab. You borrowed your lab coat. What now?",
    title: "Drive back",
  },
];

export const stopById = (id: string | undefined) =>
  STOPS.find((s) => s.id === id);

export interface WalkState {
  missed: string[]; // stops answered wrong at least once
  queue: string[]; // stops still to get right, the current one first
  tried: boolean; // the current stop has had a wrong answer
}

export const newWalk = (): WalkState => ({
  missed: [],
  queue: STOPS.map((s) => s.id),
  tried: false,
});

// a wrong answer keeps you at the stop; once you get it right it also goes to
// the back of the line, to come round again
export const answerStop = (s: WalkState, choice: number): WalkState => {
  const stop = stopById(s.queue[0]);
  if (!stop?.options[choice]) return s;
  if (stop.options[choice].why) {
    return {
      ...s,
      missed: [...new Set([...s.missed, stop.id])],
      tried: true,
    };
  }
  const rest = s.queue.slice(1);
  return { ...s, queue: s.tried ? [...rest, stop.id] : rest, tried: false };
};

export const walkComplete = (s: WalkState) => s.queue.length === 0;

// state sent by the client: known stops only, none twice
export const cleanWalk = (raw: unknown): WalkState | null => {
  const s = raw as Partial<WalkState> | null;
  const ids = (v: unknown): v is string[] =>
    Array.isArray(v) &&
    new Set(v).size === v.length &&
    v.every((id) => STOPS.some((stop) => stop.id === id));
  return s && ids(s.missed) && ids(s.queue) && typeof s.tried === "boolean"
    ? { missed: s.missed, queue: s.queue, tried: s.tried }
    : null;
};
