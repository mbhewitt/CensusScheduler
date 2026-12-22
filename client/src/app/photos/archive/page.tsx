import { PhotoArchive } from "@/app/photos/archive/PhotoArchive";
import { AuthGate } from "@/components/general/AuthGate";
import { ACCOUNT_TYPE_AUTHENTICATED } from "@/constants";

export const metadata = {
  title: "Census | Photo archive",
};

// #847: curators confirm the old archive's year, category and photographer;
// the API refuses everyone else
const PhotoArchivePage = () => (
  <AuthGate accountTypeToCheck={ACCOUNT_TYPE_AUTHENTICATED}>
    <PhotoArchive />
  </AuthGate>
);

export default PhotoArchivePage;
