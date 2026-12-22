import { Unsubscribe } from "@/app/unsubscribe/Unsubscribe";
import { UnsubscribeLink } from "@/app/unsubscribe/UnsubscribeLink";
import { AuthGate } from "@/components/general/AuthGate";
import { ACCOUNT_TYPE_AUTHENTICATED } from "@/constants";

export const metadata = {
  title: "Census | Unsubscribe",
};

// ?t= is the signed link from an email (UX-23): no sign-in. Without it, sign in
// first, as before.
const UnsubscribePage = async ({
  searchParams,
}: {
  searchParams: Promise<{ t?: string }>;
}) => {
  const { t } = await searchParams;
  return t ? (
    <UnsubscribeLink token={String(t)} />
  ) : (
    <AuthGate accountTypeToCheck={ACCOUNT_TYPE_AUTHENTICATED}>
      <Unsubscribe />
    </AuthGate>
  );
};

export default UnsubscribePage;
