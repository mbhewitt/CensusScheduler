import { AsyncLocalStorage } from "node:async_hooks";

// Who is making this request's DB writes (#620 part 2). withAuth runs each
// handler inside actorStore.run(), so any code on that request (helpers,
// emails, transactions) can stamp changed_by without passing it around.
// Outside a request (crons, startup jobs, ETL) there is no actor: NULL =
// "system".
export const actorStore = new AsyncLocalStorage<{ shiftboardId: number }>();

// SQL literal for changed_by: a validated integer or NULL. Interpolated
// rather than a ? placeholder so adding it never shifts existing params.
export const actor = (): string => {
  const id = actorStore.getStore()?.shiftboardId;
  return Number.isSafeInteger(id) ? String(id) : "NULL";
};
