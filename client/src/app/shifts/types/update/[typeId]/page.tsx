import { ShiftTypesUpdate } from "@/app/shifts/types/update/[typeId]/ShiftTypesUpdate";
import { AuthGate } from "@/components/general/AuthGate";
import { ACCOUNT_TYPE_SUPER_ADMIN } from "@/constants";

interface IShiftTypesUpdatePageProps {
  params: Promise<{ typeId: string }>;
  searchParams: Promise<{ preview?: string }>;
}

export const metadata = {
  title: "Census | Update shift type",
};
const ShiftTypesUpdatePage = async ({
  params,
  searchParams,
}: IShiftTypesUpdatePageProps) => {
  // logic
  // ------------------------------------------------------------
  const { typeId } = await params;
  const { preview } = await searchParams;

  // render
  // ------------------------------------------------------------
  return (
    <AuthGate
      accountTypeToCheck={ACCOUNT_TYPE_SUPER_ADMIN}
      permission="shift_setup:update"
    >
      <ShiftTypesUpdate compact={preview === "compact"} typeId={typeId} />
    </AuthGate>
  );
};

export default ShiftTypesUpdatePage;
