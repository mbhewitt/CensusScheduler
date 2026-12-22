// Traffic Tamer practice (#959, a game module like Gate and Airport per Mew
// 2026-12-04). Every rule comes from the 2026 Random Sampling Guide ("Working
// as a Traffic Tamer", "Gate Safety Considerations") or the 2026 Gate Sampling
// Shift Lead Guide ("Supervising Traffic Tamers"). Pure: the page plays it,
// the API checks completion with it.

export type Zone = "a" | "b" | "c";
export interface Scene {
  car?: "fast" | "queue" | "talk";
  dust?: boolean;
  door?: boolean;
  night?: boolean;
  // lettered places on the picture, when the answer is a place
  zones?: "safe" | "work";
}
export interface Choice {
  ok?: boolean;
  text: string;
  why?: string; // why this one is wrong, when the item's why isn't enough
  zone?: Zone;
}
export interface TamerItem {
  ask: string;
  choices: Choice[];
  cite: string;
  hint?: string; // shown in the guided stage
  id: string;
  scene: Scene;
  stage: "Guided" | "Mixed" | "On your own";
  topic: string; // what the debrief says to review
  why: string;
}

const ROLE_SECTION = "Random Sampling Guide: Working as a Traffic Tamer";
const SAFETY = "Random Sampling Guide: Gate Safety Considerations";
const SUPERVISING =
  "Gate Sampling Shift Lead Guide: Supervising Traffic Tamers";

export const ITEMS: TamerItem[] = [
  {
    id: "area",
    stage: "Guided",
    topic: "Where the Traffic Tamer area is",
    scene: { zones: "work" },
    ask: "Your Shift Lead sends you out. Where do you work?",
    hint: "There are two kinds of Census signs on the road.",
    choices: [
      { zone: "a", text: "A: between Gate and the Census Ahead signs" },
      {
        zone: "b",
        ok: true,
        text: "B: between the Census Ahead and Census Slow signs",
      },
      { zone: "c", text: "C: past the Census Slow signs, by the samplers" },
    ],
    why: "Stay no closer to the samplers than the Census Slow signs, and no closer to Gate than the Census Ahead signs.",
    cite: SUPERVISING,
  },
  {
    id: "face",
    stage: "Guided",
    topic: "Which way to face",
    scene: {},
    ask: "The Traffic Tamer next to you starts chatting. Which way do you face?",
    hint: "Where are the vehicles coming from?",
    choices: [
      { text: "Toward them, so it isn't rude" },
      { ok: true, text: "Toward Gate, at the traffic, even while you talk" },
      { text: "Toward the Greeters, the way traffic is heading" },
    ],
    why: "Face oncoming traffic (toward Gate) at all times, even if you are talking to someone next to you or moving within your lane.",
    cite: ROLE_SECTION,
  },
  {
    id: "goal",
    stage: "Guided",
    topic: "The two goals of the role",
    scene: {},
    ask: "What are you out here to do?",
    hint: "Samplers talk to people. You don't.",
    choices: [
      {
        ok: true,
        text: "Be highly visible, slow vehicles down, and when safe spread them between lanes",
      },
      { text: "Stop vehicles and hand out sampling forms" },
      { text: "Answer drivers' questions about Black Rock City" },
    ],
    why: "It is a silent performance: you interact with vehicles, not with the people in them. That draws interest and slows drivers, so they are readier to talk to samplers.",
    cite: ROLE_SECTION,
  },
  {
    id: "deploy",
    stage: "Guided",
    topic: "When to go out",
    scene: { car: "queue" },
    ask: "The Data Beast has just arrived at the sampling point. When do you go out into the lanes?",
    hint: "Someone tells you when.",
    choices: [
      { text: "Right away, together with the samplers" },
      { text: "Before the samplers, to warm the drivers up" },
      {
        ok: true,
        text: "When your Shift Lead deploys you, after traffic has slowed for the samplers",
      },
    ],
    why: "Shift Leads do not deploy Traffic Tamers at the same time as samplers: they wait until vehicles are being sampled, or lined up.",
    cite: "Gate Sampling Shift Lead Guide: deploying the teams",
  },
  {
    id: "lanes",
    stage: "On your own",
    topic: "Sharing the lanes",
    scene: {},
    ask: "There are two Traffic Tamers and lanes 1 to 5 are open. Your partner covers lanes 1 to 3. Which lanes are yours?",
    choices: [
      { ok: true, text: "Lanes 3 to 5" },
      { text: "All five, to be safe" },
      { text: "Lanes 6 to 10" },
    ],
    why: "Each Traffic Tamer covers several lanes. With two, one takes lanes 1–3 and the other 3–5, depending on exiting traffic.",
    cite: SUPERVISING,
  },
  {
    id: "spread",
    stage: "On your own",
    topic: "Evening out the lanes",
    scene: { car: "queue" },
    ask: "One lane is backed up and the next is nearly empty. What do you do?",
    choices: [
      {
        ok: true,
        text: "Guide approaching vehicles toward the emptier lane, if you can do it safely",
      },
      {
        text: "Step in front of a car and point it to the other lane",
        why: "Stay out of the flow of traffic. Guiding only happens when it is possible and safe.",
      },
      {
        text: "Keep at it until every lane has the same number of vehicles",
        why: "There is no need for every lane to have exactly the same number.",
      },
    ],
    why: "When possible and safe, guide traffic so the lanes are more evenly spread at the sampling points. They do not need to match exactly.",
    cite: ROLE_SECTION,
  },
  {
    id: "stopping",
    stage: "On your own",
    topic: "A vehicle that wants to chat",
    scene: { car: "talk" },
    ask: "A driver slows down next to you and leans out to talk.",
    choices: [
      { text: "Stop performing and have a friendly chat" },
      { ok: true, text: "Stay silent and do your best to wave them on" },
      {
        text: "Turn your back so they get the hint",
        why: "Never turn your back on oncoming traffic. Do your best to wave them on.",
      },
    ],
    why: "This is a silent position. If a vehicle tries to stop to talk, do your best to wave them on.",
    cite: ROLE_SECTION,
  },
  {
    id: "insists",
    stage: "On your own",
    topic: "Questions that aren't about Census",
    scene: { car: "talk" },
    ask: "They stop anyway and ask where the nearest ice is.",
    choices: [
      {
        ok: true,
        text: "Keep it short: “Census has questions, Greeters have answers.”",
      },
      { text: "Give them full directions" },
      { text: "Explain what BRC Census does and how sampling works" },
    ],
    why: "If they insist, keep it as brief as possible, and send questions that aren't about Census to the Greeters.",
    cite: ROLE_SECTION,
  },
  {
    id: "runner",
    stage: "On your own",
    topic: "A vehicle that will not stop",
    scene: { car: "fast" },
    ask: "A truck is not slowing down and clearly will not stop.",
    choices: [
      {
        text: "Step into its path with your hand up until it stops",
        why: "Never try to stop it with your body. Many oversized vehicles are driven by people who only do this once a year.",
      },
      {
        ok: true,
        text: "Let it pass, stay clear, and warn volunteers in its way",
      },
      { text: "Run alongside it, waving to get the driver's attention" },
    ],
    // owner ruling on #1017: a vehicle that will not stop is a veto, not a skip
    why: "If a vehicle refuses to stop, let it pass. Don't count on the driver to know how big the rig is or where you are. If it was due to be sampled, it is a Vehicle Veto, not a Skip: the vehicle made the decision, not us, and that could bias the sample.",
    cite: `${SAFETY}; course: Form Entries, Gate - Part 3`,
  },
  {
    id: "warn",
    stage: "On your own",
    topic: "Warning calls",
    scene: { car: "queue", door: true },
    ask: "A door swings open next to a sampler who has not seen it. What do you call out?",
    choices: [
      { text: "“Duck!”" },
      { text: "“Move!”" },
      { ok: true, text: "“Door opening!”" },
    ],
    why: "Warn nearby volunteers and be as clear as you can. Say what is happening, not “duck” or “move”.",
    cite: SAFETY,
  },
  {
    id: "cross",
    stage: "On your own",
    topic: "Passing in front of a vehicle",
    scene: { car: "queue" },
    ask: "You have to pass in front of a stopped vehicle. What do you do first?",
    choices: [
      { text: "Hurry across while the driver is looking down" },
      {
        ok: true,
        text: "Make eye contact, and put a hand up to signal them to stay stopped until you are clear",
      },
      { text: "Tap the hood so the driver knows you are there" },
    ],
    why: "Always make eye contact before you cross in front of a vehicle, and put a hand up to signal the driver to stop until you are clear.",
    cite: SAFETY,
  },
  {
    id: "move",
    stage: "Mixed",
    topic: "Moving up or down the road",
    scene: { car: "queue" },
    ask: "You need to get farther down the road, toward the samplers. How?",
    choices: [
      { text: "Walk along between the lanes; it is shortest" },
      {
        ok: true,
        text: "Cross out lane by lane at the cones to the Data Beast side, then walk along outside the flags",
      },
      {
        text: "Cross to the lane 10 side and walk up there",
        why: "Exiting traffic may be moving outside the flags on that side.",
      },
    ],
    why: "It is not safe to move forward or back while in or between lanes. Cross at the cones, toward the side where the Data Beast is parked.",
    cite: SAFETY,
  },
  {
    id: "dust",
    stage: "Mixed",
    topic: "Dust: when to leave the road",
    scene: { dust: true },
    ask: "Dust rolls in. You can see about two cones ahead.",
    choices: [
      { text: "Make your moves bigger so drivers can see you" },
      { text: "Turn away from the wind until it passes" },
      { ok: true, text: "Move to the safe zone until it clears" },
    ],
    why: "If you cannot see traffic 3 or more cones ahead because of dust, move to the safe zone until conditions improve.",
    cite: ROLE_SECTION,
  },
  {
    id: "safezone",
    stage: "Mixed",
    topic: "Where the safe zone is",
    scene: { zones: "safe" },
    ask: "Where is the Traffic Tamer safe zone?",
    choices: [
      {
        zone: "a",
        text: "A: outside the flags on the lane 10 side",
        why: "Exiting traffic may be moving outside the flags on that side.",
      },
      { zone: "b", text: "B: between lanes 2 and 3" },
      {
        zone: "c",
        ok: true,
        text: "C: outside the flags on the Data Beast side",
      },
    ],
    why: "The safe zone is outside the Gate Road flags, on the same side of the road as the Data Beast.",
    cite: ROLE_SECTION,
  },
  {
    id: "stuck",
    stage: "Mixed",
    topic: "Whiteout when you cannot leave your lane",
    scene: { dust: true },
    ask: "A sudden whiteout: you cannot safely leave your lane. What do you stay next to, best choice first?",
    choices: [
      { text: "A cone, then a sign, then a delineator" },
      { ok: true, text: "A sign, then a delineator, then a cone" },
      { text: "Nothing: stand in the middle of the lane and wave" },
    ],
    why: "Stay between lanes near a sign (best), a delineator (good) or a traffic cone (okay).",
    cite: ROLE_SECTION,
  },
  {
    id: "night",
    stage: "Mixed",
    topic: "Being seen at night",
    scene: { night: true },
    ask: "It is a night shift. What do you go out with?",
    choices: [
      {
        ok: true,
        text: "A reflective vest, your own lights, and light-up props or batons",
      },
      { text: "Your white lab coat; it shows up well enough" },
      { text: "Light-up batons only" },
    ],
    why: "Every Traffic Tamer wears a reflective vest in addition to personal lighting, and in the dark also carries light-up props and batons.",
    cite: "Gate Sampling Shift Lead Guide: Traffic Tamer Lighting",
  },
];

export const ITEM_IDS = ITEMS.map((i) => i.id);
