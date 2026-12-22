// account page form
export const HELPER_TEXT_LOCATION =
  "How to find you on playa and any other relevant info";

// contact page form — label → email recipients. The label is what
// the user sees in the To dropdown and what we store in op_messages.to;
// the email string (comma-separated, RFC-style) is what the email
// actually goes to. Keep this list short — every entry is an inbox
// that gets pinged for every routed message.
export const CONTACT_RECIPIENTS: Record<string, string> = {
  "Volunteer Coordinator": "censusvolunteercoordinators@burningman.org",
  "Census Manager": "ann.norton@burningman.org, random@burningman.org",
  "Data Nerds": "aaron.shev@burningman.org",
  "App Help/Feedback":
    "mu@burningman.org, chipper@burningman.org, rqreyes@gmail.com",
};
export const CONTACT_RECIPIENT_LABELS = Object.keys(CONTACT_RECIPIENTS).sort();
// The contact category whose submissions also post to the #app-feedback Discord
// webhook + get a "Tablet app feedback ID". Must match a CONTACT_RECIPIENTS key.
export const CONTACT_APP_FEEDBACK_LABEL = "App Help/Feedback";

// longest shift note / note about a person (#744, #765)
export const NOTE_MAX = 2000;

// #765: kinds of note about a person. Every kind but "general" is pointed out
// on the roster: relevance is by kind, never by rating (Chipper 2026-09-23).
export const PERSON_NOTE_KINDS = [
  { label: "General", value: "general" },
  { label: "Accommodation", value: "accommodation" },
  { label: "Safety", value: "safety" },
  { label: "Skill", value: "skill" },
  { label: "Preference", value: "preference" },
  { label: "Do not assign", value: "do_not_assign" },
  { label: "Standout", value: "standout" },
];

// review dialog - radio options
export const legendList = [
  "Consider for leadership",
  "Exceeds expectations",
  "Meets expectations",
  "Needs coaching",
  "Not a good fit",
];

// action types - developer mode
export const DEVELOPER_MODE_ACCOUNT_TYPE = "developerModeAccountType";
export const DEVELOPER_MODE_DATE_TIME = "developerModeDateTime";
export const DEVELOPER_MODE_DISABLE_IDLE = "developerModeDisableIdle";
export const DEVELOPER_MODE_RESET = "developerModeReset";
export const DEVELOPER_MODE_STATE_STORAGE = "developerModeStateStorage";

// developer mode - account types
export const ACCOUNT_TYPE_ADMIN = "accountTypeAdmin";
export const ACCOUNT_TYPE_AUTHENTICATED = "accountTypeAuthenticated";
export const ACCOUNT_TYPE_UNAUTHENTICATED = "accountTypeUnauthenticated";
export const ACCOUNT_TYPE_RESET = "accountTypeReset";

export const ACCOUNT_TYPE_LIST = [
  { label: "Admin", value: ACCOUNT_TYPE_ADMIN },
  { label: "Authenticated", value: ACCOUNT_TYPE_AUTHENTICATED },
  { label: "Unauthenticated", value: ACCOUNT_TYPE_UNAUTHENTICATED },
];

// shift type form - meal options
export const MEAL_LIST = [
  "None",
  "Breakfast before",
  "Breakfast after",
  "Lunch before",
  "Lunch after",
  "Dinner before",
  "Dinner after",
];

// auth gate - account type
export const ACCOUNT_TYPE_SUPER_ADMIN = "accountTypeSuperAdmin";

// action types - session
export const SESSION_BEHAVIORAL_STANDARDS = "sessionBehavioralStandards";
export const SESSION_ROLE_ITEM_ADD = "sessionRoleItemAdd";
export const SESSION_ROLE_ITEM_REMOVE = "sessionRoleItemRemove";
export const SESSION_SIGN_IN = "sessionSignIn";
export const SESSION_SIGN_OUT = "sessionSignOut";
export const SESSION_STATE_STORAGE = "sessionStateStorage";

// check-in hours
export const CHECK_IN_BEFORE_HOURS = 1;
export const CHECK_OUT_AFTER_HOURS = 2;

// No-login (walk-up) check-in window on a provisioned tablet: a shift can be
// checked into with no session from this many minutes before the shift START to
// this many minutes after the shift START. Enforced server-side in
// /api/shifts/[timeId]/volunteers; mirrored in the UI. (Per Mew 2026-08-26 —
// intentionally start-relative, unlike the broader authed SHIFT_DURING window.)
export const CHECK_IN_WINDOW_BEFORE_MIN = 30;
export const CHECK_IN_WINDOW_AFTER_MIN = 30;

// check-in types
export const SHIFT_FUTURE = "shiftFuture";
export const SHIFT_DURING = "shiftDuring";
export const SHIFT_PAST = "shiftPast";

// shift volunteer update types
export const UPDATE_TYPE_CHECK_IN = "updateTypeCheckIn";
export const UPDATE_TYPE_REVIEW = "updateTypeReview";

// idle time
export const IDLE_MINUTES = 5;

// palette
export const COLOR_BURNING_MAN_BROWN = "#2f2f2f";
export const COLOR_CENSUS_PINK = "#ea008b";

// roles
export const ROLE_ADMIN_ID = 2;
export const ROLE_BEHAVIORAL_STANDARDS_ID = 1000012;
export const ROLE_CORE_CREW_ID = 13184;
export const ROLE_EMAIL_UNSUBSCRIBED_ID = 2000020;
// exclusions (#848, migration 031)
export const ROLE_NO_LOGIN_ID = 2000040;
export const ROLE_NO_CAMPING_ID = 2000041;
export const ROLE_NO_TICKET_HELP_ID = 2000042;
export const ROLE_DO_NOT_CONTACT_ID = 2000043;
export const ROLE_FORM_EDITOR_ID = 2000044; // #844: edits forms alongside SuperAdmin
export const ROLE_CONTENT_EDITOR_ID = 2000047; // #795: edits + publishes copy alongside SuperAdmin
export const ROLE_LEAD_INVITE_ID = 2000050; // #760: asked for lead-shift preferences
export const ROLE_CENSUS_DRIVER_ID = 36983; // standing role (Mew 11/30)
export const ROLE_PUMPKIN_USER_ID = 2000030;
export const ROLE_SUPER_ADMIN_ID = 1;

// sockets
export const ADD_SHIFT_VOLUNTEER_REQ = "addShiftVolunteerReq";
export const ADD_SHIFT_VOLUNTEER_RES = "addShiftVolunteerRes";
export const CLEAR_CANVAS_REQ = "clearCanvasReq";
export const CLEAR_CANVAS_RES = "clearCanvasRes";
export const DRAW_MOVE_REQ = "drawMoveReq";
export const DRAW_MOVE_RES = "drawMoveRes";
export const REMOVE_SHIFT_VOLUNTEER_REQ = "removeShiftVolunteerReq";
export const REMOVE_SHIFT_VOLUNTEER_RES = "removeShiftVolunteerRes";
export const TOGGLE_CHECK_IN_REQ = "toggleCheckInReq";
export const TOGGLE_CHECK_IN_RES = "toggleCheckInRes";
export const UPDATE_REVIEW_REQ = "updateReviewReq";
export const UPDATE_REVIEW_RES = "updateReviewRes";

// valid arrival datenames in display order (the info page and its API, #852)
export const ARRIVAL_DATENAMES = [
  "EarlyThur",
  "EarlyFri",
  "EarlyMan",
  "PreSun",
  "PreMon",
  "PreTue",
  "PreWed",
  "PreThur",
  "PreFri",
  "PreSat",
  "OpenSun",
  "Mon",
  "Tue",
  "Wed",
  "Thur",
  "Fri",
  "BurnSat",
  "TempleSun",
];

// #852: built-in roles the Roles page won't rename, hide or delete, and
// neither will its API
export const PROTECTED_ROLE_IDS: readonly number[] = [
  ROLE_SUPER_ADMIN_ID,
  ROLE_ADMIN_ID,
  ROLE_CORE_CREW_ID,
  ROLE_BEHAVIORAL_STANDARDS_ID,
];
