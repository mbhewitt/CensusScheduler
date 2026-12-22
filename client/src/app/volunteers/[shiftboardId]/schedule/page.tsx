import { redirect } from "next/navigation";

// My Shifts is no longer a separate page — /shifts IS the agenda now (the flip).
// Redirect any old bookmarks/links here to the single Shifts page, which reads
// the signed-in volunteer from the session, filtered to their own shifts
// (UX-15).
const SchedulePage = () => {
  redirect("/shifts?mine=1");
};

export default SchedulePage;
