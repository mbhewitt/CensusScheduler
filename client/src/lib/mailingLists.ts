// The Google lists people join with a checkbox in "Get more involved with
// Census" (Mew 2026-12-31). The app keeps the ticks; etl/list_optins.py, which
// has the Google access, makes the real lists match.
export const MAILING_LISTS = ["datanerds", "yearround"] as const;
export type TMailingList = (typeof MAILING_LISTS)[number];
export const isMailingList = (list: unknown): list is TMailingList =>
  MAILING_LISTS.includes(list as TMailingList);

export interface IListAccount {
  doNotContact: boolean;
  email: string;
  onList: boolean; // at the last sync
  shiftboardId: number;
  wants: boolean;
}

// Gmail ignores dots and +tags, and Google lists a person under one spelling.
const inbox = (email: string) => {
  const [user, domain] = email.toLowerCase().split("@");
  return domain === "gmail.com" || domain === "googlemail.com"
    ? `${user.split("+")[0].replaceAll(".", "")}@gmail.com`
    : `${user}@${domain}`;
};

// Compare the ticks with a list's real members. Where the list changed since
// the last sync, the list wins: either our own change went through, or they
// joined or left through Google, and nobody who left is added again. It also
// wins for `refused` addresses, which the job could not add or take off.
export const planListSync = (
  accounts: IListAccount[],
  members: string[],
  refused: string[] = []
) => {
  const listed = new Map(members.map((m) => [inbox(m), m]));
  const stuck = new Set(refused.map(inbox));
  const add: string[] = [];
  const remove: string[] = []; // as spelled on the list
  const seen: { isMember: boolean; shiftboardId: number }[] = [];
  for (const { doNotContact, email, onList, shiftboardId, wants } of accounts) {
    const member = listed.get(inbox(email));
    const isMember = member !== undefined;
    if (isMember !== onList || stuck.has(inbox(email)))
      seen.push({ isMember, shiftboardId });
    else if (wants && !isMember && !doNotContact) add.push(email);
    else if (!wants && isMember) remove.push(member);
  }
  return { add, remove, seen };
};
