import { FormFill } from "@/app/forms/[formId]/FormFill";
import { AuthGate } from "@/components/general/AuthGate";
import { ACCOUNT_TYPE_AUTHENTICATED } from "@/constants";

export const metadata = {
  title: "Census | Form",
};
const Page = async ({ params }: { params: Promise<{ formId: string }> }) => {
  const { formId } = await params;
  return (
    <AuthGate accountTypeToCheck={ACCOUNT_TYPE_AUTHENTICATED}>
      <FormFill formId={Number(formId)} />
    </AuthGate>
  );
};

export default Page;
