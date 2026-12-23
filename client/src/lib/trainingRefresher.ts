// When a volunteer is due for a two-minute training refresher. Dates are
// "YYYY-MM-DD" (Pacific).
export const DAYS_AFTER_COURSE = 28; // "some weeks" after finishing a course
export const DAYS_BEFORE_EVENT = 14;
const TOO_FRESH = 7; // no pre-event refresher on a course just finished

export interface IRefresherQuestion {
  choices: { id: number; text: string }[];
  course: string;
  courseTitle: string;
  id: number;
  image: null | string;
  text: string;
}
export interface IResRefresher {
  doneOn: null | string; // set when done in the last two weeks
  questions: IRefresherQuestion[]; // empty = nothing due
}

export const addDays = (date: string, days: number) =>
  new Date(Date.parse(date) + days * 86_400_000).toISOString().slice(0, 10);

export const refresherDue = (
  today: string,
  completed: string[], // when each course was finished
  lastDone: null | string,
  event: null | { first: string; last: string }
) => {
  const since = lastDone ?? "";
  const weeksOn = completed.some(
    (c) => c >= since && addDays(c, DAYS_AFTER_COURSE) <= today
  );
  if (weeksOn) return true;
  if (!event) return false;
  const opens = addDays(event.first, -DAYS_BEFORE_EVENT);
  return (
    today >= opens &&
    today <= event.last &&
    since < opens &&
    completed.some((c) => addDays(c, TOO_FRESH) <= today)
  );
};
