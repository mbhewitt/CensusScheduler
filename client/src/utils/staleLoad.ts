// #1118: the rule for a failed load. An error takes the screen only when there
// is nothing to show; with content already loaded, the content stays.
export type ILoad = [error: unknown, data: unknown];

export const hasNothingToShow = (loads: ILoad[]) =>
  loads.some(([error, data]) => Boolean(error) && data === undefined);

export const isStale = (loads: ILoad[]) =>
  loads.some(([error, data]) => Boolean(error) && data !== undefined);
