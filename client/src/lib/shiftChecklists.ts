// #745: the steps a shift does the same way every time, ticked in the app.
// Each list is editable copy "shift.checklist.<key>" (headings are phases,
// bullets are steps), edited on /shared-text and live once published; the
// built-in defaults below come from the 2026 shift lead guides. The printed
// shift sheets keep their own short lists (lib/sheetChecklists.ts).
import { htmlToText } from "@/utils/richText";

export interface IChecklistSection {
  items: string[];
  title: string;
}

export const DRIVER_KEY = "position-driver";

export const checklistKey = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);

export const shiftChecklistSlug = (key: string) => `shift.checklist.${key}`;

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

export const sectionsHtml = (sections: IChecklistSection[]) =>
  sections
    .map(
      ({ title, items }) =>
        `<h3>${esc(title)}</h3><ul>${items.map((i) => `<li><p>${esc(i)}</p></li>`).join("")}</ul>`
    )
    .join("");

// every non-heading line is a step
export const parseChecklist = (html: string): IChecklistSection[] => {
  const sections: IChecklistSection[] = [];
  const text = htmlToText(html.replace(/<h[1-6][^>]*>/gi, "<p>\u0001"));
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (line.startsWith("\u0001")) {
      sections.push({ items: [], title: line.slice(1).trim() });
    } else if (line) {
      if (!sections.length) sections.push({ items: [], title: "" });
      // the column holding a ticked step's text is 500 characters
      sections.at(-1)!.items.push(line.replace(/^- /, "").slice(0, 500));
    }
  }
  return sections.filter((s) => s.items.length);
};

const CHECK_IN = "Check volunteers in on the tablet";
const DRESSED =
  "Everyone has a lab coat, name badge, water, goggles, dust mask, closed-toed shoes, and sun protection or a light";
const COMMISSARY =
  "Meal at Commissary (before or after, as the roster says): stay together, give a 15 minute warning, count heads before leaving";
const REVIEWS = "Enter a review for each volunteer, with notes";

export const SHIFT_CHECKLISTS: Record<
  string,
  { label: string; sections: IChecklistSection[] }
> = {
  "gate-sampling": {
    label: "Gate Sampling",
    sections: [
      {
        title: "Before you leave the Lab",
        items: [
          "Collect the Gate Shift Lead binder, DataBeast keys and stopwatch from the Data Entry Office",
          "Read the roster: meal timing, skip number, expected interval, driver and other leads",
          "Add this shift's data collection labels to your binder (2 labels and 1 envelope per lane)",
          "Sign out 3 or 4 radios on the sign-out sheet and check each is charged",
          "Sampling bags are restocked, and each lane's clicker works and reads zero",
          "DataBeast has no MOOP (Matter Out Of Place: litter), has drinking water and spare supplies",
          CHECK_IN,
          DRESSED,
          "Enough samplers for the shift (usually 20)",
          "Headcount once everyone is aboard; nothing trailing outside the DataBeast",
        ],
      },
      {
        title: "Going out",
        items: [
          COMMISSARY,
          "Go over the script, safety rules and the skip, interval and lane numbers with samplers",
          "Lead riding with the driver radios Lighthouse before passing Greeters: one Census vehicle traveling Greeters to Census on the east side",
        ],
      },
      {
        title: "At the sampling point",
        items: [
          "Radio Gate that Census is about to go on shift; ask which lanes are open and where exiting traffic is",
          "Dawn, dusk or night: turn both light towers on before anyone enters a lane. If two are not there, do not deploy; radio Census Lab",
          "Decide the interval number",
          "Put out delineators and signs if needed",
          "Hand out sampling bags by lane",
          "Coach samplers, give breaks and remind people to drink water",
          "Remind teams: a vehicle that will not stop is a Vehicle Veto; a skip is only when Census decides not to sample",
        ],
      },
      {
        title: "Closing the shift",
        items: [
          "Note the end time on the roster",
          "Bring samplers and Traffic Tamers in and thank them",
          "Record each lane's clicker count on the roster and twice on its envelope, with any method errors",
          "Put each lane's forms in its envelope with 2 labels, then into the collection bin",
          "Reset clickers to zero and restock the sampling bags, with no completed forms left inside",
          "Collect Traffic Tamer props and borrowed lights; turn off the light towers if you turned them on",
          "Radio Gate that Census samplers are off Gate Road",
          "Headcount aboard, then radio Lighthouse before the DataBeast moves: traveling Census to Greeters on the east side",
        ],
      },
      {
        title: "Back at the Lab",
        items: [
          "Thank your volunteers again",
          "Collect borrowed lab coats and clear the MOOP out of the DataBeast",
          "Take the data envelopes to the Data Entry Office and put the bins back in the DataBeast",
          "Return the radios to the charger and note the time on the sign-out sheet",
          REVIEWS,
          "Return the Shift Lead binder to the Data Entry Office",
        ],
      },
    ],
  },
  "airport-sampling": {
    label: "Airport Sampling",
    sections: [
      {
        title: "Before you leave the Lab",
        items: [
          "Collect the Airport Shift Lead binder, with envelope labels and meal passes",
          "Check the sampling bags and the shift lead bag: forms, pencils, stickers, data sheets and scripts",
          "The numbered cards are complete and in order, and the clicker works",
          "Sign out a radio on the sign-out sheet and check it is charged",
          "Sign out the vehicle keys; load the bags; check drinking water",
          CHECK_IN,
          DRESSED,
          "At least 3 samplers (the vehicle carries 7 volunteers)",
          "Headcount; everyone seated and nothing trailing outside before the vehicle moves",
        ],
      },
      {
        title: "Going out",
        items: [
          COMMISSARY,
          "Quiz samplers: participation is voluntary and confidential; how to fill in the top of the form",
        ],
      },
      {
        title: "At the airport",
        items: [
          "Introduce the Census team to Airport staff",
          "Coach samplers, give breaks and remind people to drink water",
          "Watch for arriving planes and be ready for a surge",
        ],
      },
      {
        title: "Closing the shift",
        items: [
          "Stop counting passengers and collect every completed form",
          "Record the final clicker or card number and the end time on the roster",
          "Seal the data envelope with 2 labels, each with the final number",
          "Zero the clicker, reorder the cards and put them back in the right bag",
          "Turn the Census signs so passengers know to skip the booth",
          "Thank your volunteers",
          "Headcount; everyone seated before the vehicle moves",
        ],
      },
      {
        title: "Back at the Lab",
        items: [
          "Collect borrowed lab coats and clear the MOOP (litter) out of the vehicle",
          "Put completed forms in the box in the Data Entry Office",
          "Restock the sampling bags",
          "Return the radio and vehicle keys and sign them back in",
          REVIEWS,
          "Return the Shift Lead binder to the Data Entry Office",
        ],
      },
    ],
  },
  "data-entry": {
    label: "Data Entry",
    sections: [
      {
        title: "Before the shift",
        items: [
          "Unlock the Data Entry Office and turn on the air conditioning",
          "Read the roster and the Post Arrival updates",
          "Enough working computers for the Wizzes (data entry volunteers) signed up",
          "Set out the forms to key: Gate first, then Burner Express, then Airport; older before newer",
        ],
      },
      {
        title: "Starting",
        items: [
          CHECK_IN,
          "Explain the four critical rules and train your Wizzes",
          "Spot-check the first forms each Wiz keys",
        ],
      },
      {
        title: "During the shift",
        items: [
          "Spot-check again and note any form problems",
          "Remind people to take breaks",
          "30 minutes before the end: nobody opens a new envelope they cannot finish",
        ],
      },
      {
        title: "Wrapping up",
        items: [
          "Everyone saves their file and checks it is named for them and the shift",
          "Copy the shift's files to the 3 thumb drives, from every computer used",
          "Check, label and store the completed envelopes",
          "Thank your volunteers",
          REVIEWS,
        ],
      },
    ],
  },
  "lab-host": {
    label: "Lab Host",
    sections: [
      {
        title: "Before the shift",
        items: [
          "Collect the Outreach Shift Lead binder and read the Post Arrival updates",
          "Sign out a radio and tell the Outreach Coordinator you have arrived",
          "Gather the tablet, ID stamp, stickers, information resources, field note journals and umbrellas",
          "Enough meal passes for the Lab Host crew (4 hour shifts)",
          CHECK_IN,
        ],
      },
      {
        title: "During the shift",
        items: [
          "Introductions, the plan for the shift and roles",
          "Show new Hosts around the Lab",
          "Coach Hosts, rotate roles, give breaks and remind people to drink water",
        ],
      },
      {
        title: "Closing the shift",
        items: [
          "Tidy the Lab, store supplies and do a MOOP (litter) sweep",
          "Loaner lab coats back on the rack, pockets emptied",
          "Return the radio and note the time on the sign-out sheet",
          "Thank your volunteers",
          REVIEWS,
          "Put the tablets on charge and return the binder to the Data Entry Office",
        ],
      },
    ],
  },
  "pop-up-lab-host": {
    label: "Pop Up Lab Host",
    sections: [
      {
        title: "Before you leave the Lab",
        items: [
          "Collect the Outreach Shift Lead binder and read the Post Arrival updates",
          "Sign out a charged radio and tell the Outreach Coordinator you have arrived",
          "Load the tablet, ID stamp, stickers, information resources and umbrellas",
          CHECK_IN,
          "At least 3 Hosts; one rides with the driver as spotter and radio contact",
          "Headcount; nothing trailing outside the DataBeast before it moves",
        ],
      },
      {
        title: "During the shift",
        items: [
          "Introductions, the plan for the shift and roles",
          "Coach Hosts, rotate roles, give breaks and remind people to drink water",
          "Start back 30 minutes before the shift ends",
        ],
      },
      {
        title: "Back at the Lab",
        items: [
          "Clear the MOOP (litter) and store supplies on the DataBeast for the next shift",
          "Return the radio and note the time on the sign-out sheet",
          "Thank your volunteers",
          REVIEWS,
          "Return the Shift Lead binder to the Data Entry Office",
        ],
      },
    ],
  },
  // for whoever drives, on any shift with a driver position
  [DRIVER_KEY]: {
    label: "Driver",
    sections: [
      {
        title: "Before the vehicle moves",
        items: [
          "Unplug the DataBeast from shore power",
          "Check the antifreeze: the indicator should be green, not pink",
          "Everyone seated, nothing trailing outside",
        ],
      },
      {
        title: "Back at the Lab",
        items: [
          "Plug the DataBeast back in to charge",
          "Report anything broken, leaking or running low to a coordinator",
        ],
      },
    ],
  },
};
