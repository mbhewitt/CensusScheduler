// UX-41: plain names and groups for the roles list on a person. Name based:
// op_roles has no category column; add one if admins want to file roles
// themselves.
export const ROLE_DISPLAY_NAMES: Record<string, string> = {
  BurnerProfileUpdated: "Burner Profile Updated",
  CensusLabCamp: "Camping with Census Lab",
  CensusTicket: "Census Ticket",
  ContentEditor: "Content editor",
  CounterCultureCamp: "Camping with Counter Culture",
  DataEntryVC: "Data Entry VC",
  DoNotContact: "Do not contact",
  DriverVC: "Driver VC",
  EmailUnsubscribed: "Unsubscribed from email",
  FormEditor: "Form editor",
  LeadInvite: "Invited to lead",
  NewWAPstartdate: "New WAP start date",
  NoCamping: "No camping",
  NoLogin: "Sign-in blocked",
  NoTicketHelp: "No ticket help",
  OrgAccount: "Organization account",
  OtherSAP: "Other SAP",
  OutreachVC: "Outreach VC",
  PumpkinUser: "Pumpkin user",
  ResetPassword: "Reset passcodes",
  SamplingGameAirport: "Sampling game: Airport",
  SamplingGameGate: "Sampling game: Gate",
  SamplingVC: "Sampling VC",
  SetupStrikeVC: "Setup/Strike VC",
  ShiftEditor: "Shift editor",
  SuperAdmin: "Super Admin",
  TestAccount: "Test account",
  TrainingCensusBasicsComplete: "Training: Census Basics",
  TrainingDataBeastDriverComplete: "Training: Data Beast Driver",
  TrainingDataEntryWizComplete: "Training: Data Entry Wiz",
  TrainingOutReachComplete: "Training: OutReach",
  TrainingRandomSamplingComplete: "Training: Random Sampling",
  TrainingWelcomeComplete: "Training: Welcome",
  VolunteerCoordinator: "Volunteer Coordinator",
  WAP_V_override: "WAP V override",
  campingLocation: "Camping location",
  emergencyContact: "Emergency contact",
};

export const roleLabel = (name: string) => ROLE_DISPLAY_NAMES[name] ?? name;

// first match wins, so "Census Training Lead" is a lead, not training
const GROUPS: [string, RegExp][] = [
  [
    "Access and admin",
    /^(SuperAdmin|Admin|Manager|VolunteerCoordinator|ShiftEditor|FormEditor|ContentEditor|ResetPassword|Statistician|PumpkinUser)$|VC$/,
  ],
  ["Leads", /Lead$|^LeadInvite$/],
  [
    "Account and contact",
    /^(DoNotContact|EmailUnsubscribed|NoLogin|TestAccount|OrgAccount|Not This Year|BurnerProfileUpdated|emergencyContact)$/,
  ],
  ["Training and onboarding", /^Training|test-out|Behavioral Standards/i],
  ["Camping, ticket and pass", /camp|ticket|SAP|WAP|^Staff$/i],
  ["Crew and jobs", /./],
];

export const roleGroup = (name: string) =>
  GROUPS.find(([, match]) => match.test(name))![0];

// the order the groups are shown in (not the order they are matched in)
const ORDER = [
  "Access and admin",
  "Leads",
  "Crew and jobs",
  "Training and onboarding",
  "Camping, ticket and pass",
  "Account and contact",
];

// by group, then by plain name
export const compareRoles = (a: { name: string }, b: { name: string }) =>
  ORDER.indexOf(roleGroup(a.name)) - ORDER.indexOf(roleGroup(b.name)) ||
  roleLabel(a.name).localeCompare(roleLabel(b.name));
