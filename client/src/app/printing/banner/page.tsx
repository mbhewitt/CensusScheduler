import { Banner } from "@/app/printing/banner/Banner";
import { AuthGate } from "@/components/general/AuthGate";
import { ACCOUNT_TYPE_SUPER_ADMIN } from "@/constants";

export const metadata = {
  title: "Census | Banner",
};

const BannerPage = () => (
  <AuthGate accountTypeToCheck={ACCOUNT_TYPE_SUPER_ADMIN}>
    <Banner />
  </AuthGate>
);

export default BannerPage;
