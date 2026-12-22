import { FormEdit } from "@/app/forms/[formId]/edit/FormEdit";
import { AuthGate } from "@/components/general/AuthGate";
import { ACCOUNT_TYPE_AUTHENTICATED } from "@/constants";

export const metadata = {
  title: "Census | Edit form",
};
const Page = async ({ params }: { params: Promise<{ formId: string }> }) => {
  const { formId } = await params;
  return (
    <AuthGate accountTypeToCheck={ACCOUNT_TYPE_AUTHENTICATED}>
      <FormEdit formId={Number(formId)} />
    </AuthGate>
  );
};

export default Page;
