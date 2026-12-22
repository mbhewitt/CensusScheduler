import { FormFill } from "@/app/forms/[formId]/FormFill";
import { AuthGate } from "@/components/general/AuthGate";
import { ACCOUNT_TYPE_AUTHENTICATED } from "@/constants";

export const metadata = {
  title: "Census | Form",
};
const Page = async ({
  params,
  searchParams,
}: {
  params: Promise<{ formId: string }>;
  searchParams: Promise<{ for?: string }>;
}) => {
  const { formId } = await params;
  const { for: forId } = await searchParams;
  return (
    <AuthGate accountTypeToCheck={ACCOUNT_TYPE_AUTHENTICATED}>
      <FormFill forId={forId} formId={Number(formId)} key={forId} />
    </AuthGate>
  );
};

export default Page;
