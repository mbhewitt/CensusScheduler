import { PastShifts } from "@/app/volunteers/[shiftboardId]/history/PastShifts";
import { AuthGate } from "@/components/general/AuthGate";
import { ACCOUNT_TYPE_AUTHENTICATED } from "@/constants";

interface IPastShiftsPageProps {
  params: Promise<{ shiftboardId: string }>;
}

export const metadata = {
  title: "Census | Past shifts",
};
const PastShiftsPage = async ({ params }: IPastShiftsPageProps) => {
  const { shiftboardId } = await params;

  return (
    <AuthGate accountTypeToCheck={ACCOUNT_TYPE_AUTHENTICATED}>
      <PastShifts shiftboardId={Number(shiftboardId)} />
    </AuthGate>
  );
};

export default PastShiftsPage;
