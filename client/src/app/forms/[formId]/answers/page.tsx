import { FormAnswers } from "@/app/forms/[formId]/answers/FormAnswers";
import { AuthGate } from "@/components/general/AuthGate";
import { ACCOUNT_TYPE_AUTHENTICATED } from "@/constants";

export const metadata = {
  title: "Census | Form answers",
};
const Page = async ({ params }: { params: Promise<{ formId: string }> }) => {
  const { formId } = await params;
  return (
    <AuthGate accountTypeToCheck={ACCOUNT_TYPE_AUTHENTICATED}>
      <FormAnswers formId={Number(formId)} />
    </AuthGate>
  );
};

export default Page;
