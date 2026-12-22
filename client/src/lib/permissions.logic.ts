// Pure grant matching for configurable permissions (#804, #940). No db
// imports, so it's unit-testable; permissions.ts loads grants + facts.

// The catalog lives in code: a permission only means something once a route
// checks it. Labels show on the /permissions page.
export const PERMISSIONS = {
  "entry:export": "Download survey data (#734)",
  "entry:key": "Key survey forms on a data-entry laptop",
  "entry:lead": "Fix survey forms keyed on shifts you lead",
  "entry:view": "See all keyed survey forms",
  "permissions:manage": "Edit permissions",
  "reviews:view": "See reviews",
  "reviews:write": "Leave reviews",
  "shift:cancel": "Cancel a shift",
  "shift_checklist:use": "Tick the shift checklist",
  "shift_notes:view": "Read shift notes",
  "shift_notes:write": "Add shift notes",
  "shift_setup:update": "Edit shifts",
  "shift_volunteers:add": "Add someone to a shift",
  "shift_volunteers:check_in": "Check someone in",
  "shift_volunteers:remove": "Remove someone from a shift",
  "training:edit": "Edit the training pages (#817)",
  "volunteer_passcode:reset": "Look up and reset a passcode",
} as const;
export type Permission = keyof typeof PERMISSIONS;
export const isPermission = (p: unknown): p is Permission =>
  typeof p === "string" && Object.hasOwn(PERMISSIONS, p);

export const GRANTEE_TYPES = [
  "anyone",
  "signed_in",
  "role",
  "shift_lead",
] as const;
export const RELATIONSHIPS = ["everyone", "self", "shift"] as const;
export const SUBJECTS = ["any", "lead", "non_lead"] as const;
export const PLACES = ["any", "on_playa", "off_playa"] as const;
export type GranteeType = (typeof GRANTEE_TYPES)[number];
export type Relationship = (typeof RELATIONSHIPS)[number];
export type Subject = (typeof SUBJECTS)[number];
export type Place = (typeof PLACES)[number];

export interface Grant {
  granteeId: null | number;
  granteeType: GranteeType;
  place: Place;
  relationship: Relationship;
  subject: Subject;
  windowKey: null | string;
}

// What we know about the actor and the thing acted on, for one check.
export interface Facts {
  isSelf: boolean; // the person acted on is the actor
  leadOnShift: boolean; // the actor holds a lead position on this shift
  onPlaya: boolean;
  onShift: boolean; // the actor (and the person acted on) are on the shift
  openWindows: ReadonlySet<string>;
  roleIds: ReadonlySet<number>;
  signedIn: boolean;
  subjectIsLead: boolean | null; // null: no person acted on, or not on it
}

export const grantApplies = (g: Grant, f: Facts): boolean => {
  const grantee =
    g.granteeType === "anyone" ||
    (f.signedIn &&
      (g.granteeType === "signed_in" ||
        (g.granteeType === "role" &&
          g.granteeId !== null &&
          f.roleIds.has(g.granteeId)) ||
        (g.granteeType === "shift_lead" && f.leadOnShift)));
  const place = g.place === "any" || (g.place === "on_playa") === f.onPlaya;
  const related =
    g.relationship === "everyone" ||
    (g.relationship === "self" && f.isSelf) ||
    (g.relationship === "shift" && f.onShift);
  const subject =
    g.subject === "any" ||
    (g.subject === "lead" && f.subjectIsLead === true) ||
    (g.subject === "non_lead" && f.subjectIsLead === false);
  const open = g.windowKey === null || f.openWindows.has(g.windowKey);
  return grantee && place && related && subject && open;
};

export const isAllowed = (grants: readonly Grant[], f: Facts): boolean =>
  grants.some((g) => grantApplies(g, f));

// cascading roles: everything `held` includes, transitively
export const expandRoles = (
  held: readonly number[],
  includes: readonly (readonly [number, number])[]
): Set<number> => {
  const all = new Set(held);
  for (const id of all)
    for (const [role, included] of includes) if (role === id) all.add(included);
  return all;
};
