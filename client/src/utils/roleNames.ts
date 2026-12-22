// What volunteers see for internal role names; anything else shows as stored.
export const ROLE_DISPLAY_NAMES: Record<string, string> = {
  CounterCultureCamp: "Camping with Counter Culture",
  CensusLabCamp: "Camping with Census Lab",
  CensusTicket: "Census Ticket",
  BurnerProfileUpdated: "Burner Profile Updated",
  OtherSAP: "Other SAP",
  TrainingCensusBasicsComplete: "Training: Census Basics",
  TrainingRandomSamplingComplete: "Training: Random Sampling",
  TrainingOutReachComplete: "Training: OutReach",
  TrainingDataEntryWizComplete: "Training: Data Entry Wiz",
  TrainingDataBeastDriverComplete: "Training: Data Beast Driver",
  TrainingWelcomeComplete: "Training: Welcome",
};

export const roleDisplayName = (role: string) =>
  ROLE_DISPLAY_NAMES[role] ?? role;
