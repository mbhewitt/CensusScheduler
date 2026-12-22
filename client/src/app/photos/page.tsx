import { Photos } from "@/app/photos/Photos";
import { AuthGate } from "@/components/general/AuthGate";
import { ACCOUNT_TYPE_AUTHENTICATED } from "@/constants";

export const metadata = {
  title: "Census | Photos",
};

// signed-in volunteers' Census photos (#762); the API enforces who sees what
const PhotosPage = () => (
  <AuthGate accountTypeToCheck={ACCOUNT_TYPE_AUTHENTICATED}>
    <Photos />
  </AuthGate>
);

export default PhotosPage;
