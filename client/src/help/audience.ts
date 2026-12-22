// Who a topic or a block is for: tags joined by "&" (all) and "|" (any), with
// "!" for not. "admin | perm:shift_setup:update", "signed-in & !pink-tablet".
// The server decides the tags (help/facts.ts) and only sends what matches.

// the fixed tags; "perm:<permission>" is also allowed
export const HELP_TAGS = [
  "signed-in",
  "admin",
  "content-editor",
  "form-editor",
  "form-results",
  "lead-round",
  "lead", // leads somewhere: a lead role, or signed up for a lead position
  "on-playa",
  "pink-tablet", // a provisioned Census tablet
  "phone", // narrow screen, where lists become cards
  "read-only",
  "okta", // Burner Profile sign-in is configured
  "record:other", // the page shows someone else's record
  "shift:add-others",
  "shift:check-in",
  "shift:remove-others",
  "shift:cancel",
  "shift:review",
  "shift:future",
  "shift:during",
  "shift:past",
  "shift:canceled",
] as const;

// Where and how you are looking. On /help and in print these are not asked, so
// every version is shown and the reader can learn the other ones. Nothing here
// grants anything: permission tags are never in this list.
export const CONTEXT_TAGS: ReadonlySet<string> = new Set([
  "on-playa",
  "pink-tablet",
  "phone",
  "record:other",
  "shift:future",
  "shift:during",
  "shift:past",
  "shift:canceled",
]);

const terms = (expr: string) =>
  expr.split("|").map((all) => all.split("&").map((t) => t.trim()));

export const tagsIn = (expr: string) =>
  terms(expr)
    .flat()
    .map((t) => t.replace(/^!/, ""));

export const matches = (
  expr: string | undefined,
  facts: ReadonlySet<string>,
  anyContext = false
): boolean =>
  !expr ||
  terms(expr).some((all) =>
    all.every((term) => {
      const not = term.startsWith("!");
      const tag = not ? term.slice(1) : term;
      return (anyContext && CONTEXT_TAGS.has(tag)) || facts.has(tag) !== not;
    })
  );
