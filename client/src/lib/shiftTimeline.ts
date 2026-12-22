// Shift timeline practice (#967 backlog: "drag the steps into order"), from
// the 2026 Random Sampling Guide ("Basic Shift Logistics", "Closing the
// Shift") and the Random Sampling course ("Shift Timeline", "Closing the
// Shift"). Steps the sources don't order share a rank. Pure: the page plays
// it, the API checks completion with it.

import type { OrderStep } from "@/lib/tapOrder";

export interface TimelineRound {
  ask: string;
  cite: string;
  hint?: string;
  id: string;
  stage: "Guided" | "Mixed" | "On your own";
  steps: OrderStep[]; // in the (mixed up) order they are offered
  topic: string;
}

export const ROUNDS: TimelineRound[] = [
  {
    id: "big",
    stage: "Guided",
    topic: "The shape of a sampling shift",
    ask: "Start with the big picture. Tap the parts of a sampling shift in order.",
    hint: "Every shift starts and ends in the same place.",
    cite: "Random Sampling Guide: Basic Shift Logistics; course: Shift Timeline",
    steps: [
      {
        id: "sample",
        rank: 3,
        label: "Sample vehicles at the sampling point",
        why: "About an hour and a half of sampling.",
      },
      {
        id: "back",
        rank: 5,
        label: "End the shift back at Census Lab",
        why: "All shifts start and end at Census Lab.",
      },
      {
        id: "meet",
        rank: 1,
        label: "Meet at Census Lab",
        why: "Everyone on the shift meets here before the start time.",
      },
      {
        id: "pack",
        rank: 4,
        label: "Organize the data and leave no trace",
        why: "About 10 to 15 minutes after sampling.",
      },
      {
        id: "ride",
        rank: 2,
        label: "Ride together to the sampling point",
        why: "Everyone travels in a Census vehicle. Do not get there on your own.",
      },
    ],
  },
  {
    id: "before",
    stage: "On your own",
    topic: "What happens before you start sampling",
    ask: "You have a Gate shift today. Put the start of it in order.",
    cite: "Random Sampling course: Shift Timeline",
    steps: [
      {
        id: "load",
        rank: 3,
        label: "Load up when the Shift Leads announce it",
        why: "Stay near the Census Lab lounge so you don't miss the call.",
      },
      {
        id: "brief",
        rank: 5,
        label: "Your Shift Lead tells you where to go and what to do",
      },
      {
        id: "arrive",
        rank: 1,
        label: "Arrive at Census Lab 10 minutes early",
      },
      {
        id: "skills",
        rank: 4,
        label: "Skills practice on the way to the sampling site",
      },
      {
        id: "checkin",
        rank: 2,
        label: "Check in with a Shift Lead who has a tablet",
        why: "That is how your shift gets recorded.",
      },
    ],
  },
  {
    id: "close",
    stage: "On your own",
    topic: "Closing the shift",
    ask: "A Gate shift is winding down. Put the close in order.",
    cite: "Random Sampling Guide and course: Closing the Shift",
    steps: [
      {
        id: "handover",
        rank: 5,
        label: "Give the Shift Leads all surveys, materials and your clicker",
        why: "The clicker still shows your last number.",
      },
      {
        id: "call",
        rank: 1,
        label: "A Shift Lead says the shift is about to end",
        why: "They also say whether to sample any more vehicles.",
      },
      {
        id: "cross",
        rank: 3,
        label: "Cross out of the lanes and go to the Data Beast",
      },
      {
        id: "tops",
        rank: 2,
        label: "Finish the tops of any forms",
      },
      {
        id: "home",
        rank: 7,
        label: "At Census Lab, check your lab coat pockets and head off",
        why: "Return a borrowed lab coat, and take no Census materials with you.",
      },
      {
        id: "sort",
        rank: 4,
        label: "Put the forms in order by clicker number",
      },
      {
        id: "sweep",
        rank: 2,
        label: "Check your spot for MOOP (matter out of place) and your things",
      },
      {
        id: "site",
        rank: 6,
        label: "Put everything back at the site and check it for MOOP",
        why: "Leave no trace.",
      },
    ],
  },
  {
    id: "whole",
    stage: "Mixed",
    topic: "The whole shift, commissary included",
    ask: "On today's shift the team eats after sampling. Put the whole shift in order.",
    cite: "Random Sampling Guide: Basic Shift Logistics; course: Shift Timeline",
    steps: [
      {
        id: "hand",
        rank: 6,
        label: "Hand in forms, materials and your clicker",
      },
      {
        id: "eat",
        rank: 7,
        label: "Eat at the staff commissary with the team, lab coat on",
        why: "The meal can be at the start or the end of a shift. Stay with your team either way.",
      },
      { id: "arrive", rank: 1, label: "Arrive at Census Lab 10 minutes early" },
      { id: "sample", rank: 4, label: "Sample in your lane" },
      { id: "ride", rank: 2, label: "Ride to the sampling point together" },
      {
        id: "lab",
        rank: 8,
        label: "Back to Census Lab, where the shift ends",
      },
      { id: "post", rank: 3, label: "Get your post from your Shift Lead" },
      {
        id: "cross",
        rank: 5,
        label: "Cross out of the lanes to the Data Beast",
      },
    ],
  },
];

export const ROUND_IDS = ROUNDS.map((r) => r.id);
