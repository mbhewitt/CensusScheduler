import { Home } from "@/app/Home";

export const metadata = { title: "Census | Public Home" };

// The signed-out Home, reachable while signed in (Super admin → Public Home
// page) so its copy can be edited (#795).
const PublicHomePage = () => <Home isPublicView />;

export default PublicHomePage;
