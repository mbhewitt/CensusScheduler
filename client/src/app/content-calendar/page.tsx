import { ContentCalendar } from "@/app/content-calendar/ContentCalendar";
import { AuthGate } from "@/components/general/AuthGate";
import { ACCOUNT_TYPE_AUTHENTICATED } from "@/constants";

export const metadata = {
  title: "Census | Content calendar",
};

// #850; the API lets only ContentEditors, FormEditors and Admins in
const ContentCalendarPage = () => (
  <AuthGate accountTypeToCheck={ACCOUNT_TYPE_AUTHENTICATED}>
    <ContentCalendar />
  </AuthGate>
);

export default ContentCalendarPage;
