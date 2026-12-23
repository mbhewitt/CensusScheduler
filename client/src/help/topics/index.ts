// Every help topic, one file per area so writers do not collide. The order
// here is the order on /help, and the order of a page's topics under its "?".
// Server only (see help/server.ts).
import type { IHelpTopic } from "../types";

import { ACCOUNT_TOPICS } from "./account";
import { FORMS_TOPICS } from "./forms";
import { GENERAL_TOPICS } from "./general";
import { HELP_EDITING_TOPICS } from "./help-editing";
import { HOME_TOPICS } from "./home";
import { PEOPLE_TOPICS } from "./people";
import { PUBLIC_TOPICS } from "./public";
import { SETUP_TOPICS } from "./setup";
import { SHIFT_TOPICS } from "./shifts";
import { TABLET_TOPICS } from "./tablet";
import { TRAINING_TOPICS } from "./training";

export const TOPICS: IHelpTopic[] = [
  ...GENERAL_TOPICS,
  ...ACCOUNT_TOPICS,
  ...HOME_TOPICS,
  ...SHIFT_TOPICS,
  ...TRAINING_TOPICS,
  ...FORMS_TOPICS,
  ...PUBLIC_TOPICS,
  ...PEOPLE_TOPICS,
  ...SETUP_TOPICS,
  ...HELP_EDITING_TOPICS,
  ...TABLET_TOPICS,
];
