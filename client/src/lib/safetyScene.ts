// Safety scene (#967 backlog): a picture of the Gate sampling line; find what
// is unsafe. Every hazard is from the 2026 Random Sampling Guide ("Gate
// Safety Considerations", "What to Bring") or the course's Safety page. Pure:
// the page plays it, the API checks completion with it.

export type Art =
  | "along"
  | "back"
  | "covered"
  | "cross"
  | "dark"
  | "goggles"
  | "hitch"
  | "lead"
  | "lit"
  | "meet"
  | "park"
  | "phone"
  | "ride"
  | "sandals"
  | "side"
  | "stopped"
  | "warn"
  | "wave";

export interface Spot {
  art: Art;
  hazard: boolean;
  look: string; // what is in the picture, without judging it
  topic: string;
  why: string;
}

export interface SafetyScene {
  ask: string;
  dust?: boolean;
  id: string;
  night?: boolean;
  spots: Spot[];
  stage: "Guided" | "Mixed" | "On your own";
  topic: string;
}

const GUIDE = "Random Sampling Guide: Gate Safety Considerations";

export const CITE = `${GUIDE} and What to Bring; course: Safety`;

export const SCENES: SafetyScene[] = [
  {
    id: "day",
    stage: "Guided",
    topic: "The sunny day shift",
    ask: "A day shift on Gate Road. Traffic comes from Gate, on the left. Three of these are unsafe: tap them.",
    spots: [
      {
        art: "side",
        hazard: false,
        look: "A sampler beside a Census sign, at the side of the lane, facing left toward Gate",
        topic: "Where to stand",
        why: "At the side of the lane, by the signpost, facing the traffic.",
      },
      {
        art: "stopped",
        hazard: true,
        look: "A volunteer standing in the middle of the lane, with a car coming",
        topic: "Standing in the lane",
        why: "Stay out of the flow of traffic: stay to the sides of your lane, in front of the Census signposts.",
      },
      {
        art: "back",
        hazard: true,
        look: "A volunteer facing right toward the Greeters, with a car coming from the left",
        topic: "Back to traffic",
        why: "Always face toward Gate, toward oncoming traffic.",
      },
      {
        art: "lead",
        hazard: false,
        look: "A Shift Lead with an umbrella, watching from outside the lanes",
        topic: "The Shift Lead's place",
        why: "A Shift Lead watches the line from the side.",
      },
      {
        art: "wave",
        hazard: false,
        look: "A sampler at the stop sign, waving a car up to it",
        topic: "Letting vehicles come to you",
        why: "Wave vehicles up to the sampling point and wait until they have stopped there.",
      },
      {
        art: "phone",
        hazard: true,
        look: "A volunteer looking at a phone beside the lane",
        topic: "Phones",
        why: "No personal devices, such as cell phones, during your sampling shift, especially within the lanes.",
      },
    ],
  },
  {
    id: "dust",
    stage: "On your own",
    dust: true,
    topic: "Dust blowing through",
    ask: "The wind picks up and dust is blowing. Three of these are unsafe: tap them.",
    spots: [
      {
        art: "hitch",
        hazard: true,
        look: "A volunteer stepping over the tow hitch between a truck and its trailer",
        topic: "Tow hitches",
        why: "Never step across the tow hitch between a tow vehicle and its trailer.",
      },
      {
        art: "covered",
        hazard: false,
        look: "A volunteer in goggles and a dust mask, facing left into the dust",
        topic: "Dust gear",
        why: "Goggles and a dust mask on, still facing the traffic.",
      },
      {
        art: "meet",
        hazard: true,
        look: "A sampler walking out to meet a car that is still short of the stop sign",
        topic: "Walking out to meet a vehicle",
        why: "Vehicles stop at the stop sign at the sampling point. If you walk forward to meet one, you are out of your Shift Lead's sight.",
      },
      {
        art: "cross",
        hazard: false,
        look: "A volunteer at a cone, hand up, looking at the driver of a waiting car before crossing",
        topic: "Crossing in front of a vehicle",
        why: "Eye contact and a hand up before passing in front of a vehicle.",
      },
      {
        art: "goggles",
        hazard: true,
        look: "A volunteer in the blowing dust with bare eyes and no dust mask",
        topic: "Goggles and dust mask",
        why: "Goggles and a dust mask are on the what-to-bring list for every shift. This is when you need them on.",
      },
      {
        art: "park",
        hazard: false,
        look: "A sampler at the window of a stopped car showing P for park",
        topic: "Park before approaching",
        why: "Ask drivers to confirm the vehicle is in park before approaching.",
      },
    ],
  },
  {
    id: "night",
    stage: "Mixed",
    night: true,
    topic: "After dark",
    ask: "A night shift. Find everything that is unsafe; this time we don't say how many.",
    spots: [
      {
        art: "lit",
        hazard: false,
        look: "A volunteer in a reflective vest with a personal light",
        topic: "Being seen",
        why: "Reflective gear and your own light: visible.",
      },
      {
        art: "dark",
        hazard: true,
        look: "A volunteer in a lab coat with no light",
        topic: "Your own light",
        why: "We provide reflective gear and light towers at night, but you must have your own personal lighting as well.",
      },
      {
        art: "ride",
        hazard: true,
        look: "A volunteer climbing into a participant's vehicle",
        topic: "Getting into vehicles",
        why: "Stay with your team. Do not get into anyone's vehicle.",
      },
      {
        art: "warn",
        hazard: false,
        look: "A volunteer with a light calling “Door opening!” to a partner",
        topic: "Warning each other",
        why: "Warn nearby volunteers, as clearly as you can.",
      },
      {
        art: "along",
        hazard: true,
        look: "A volunteer with a light walking along the road between two lanes of cars",
        topic: "Walking along the road",
        why: "It is not safe to move forward or back in or between lanes. Cross out at the cones to the Data Beast side.",
      },
      {
        art: "sandals",
        hazard: true,
        look: "A volunteer with a light, wearing sandals",
        topic: "Footwear",
        why: "Wear closed-toed shoes or boots: you work around moving vehicles.",
      },
    ],
  },
];

export const SCENE_IDS = SCENES.map((s) => s.id);
