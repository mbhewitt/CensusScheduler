import { Reviews } from "@/app/reviews/Reviews";
import { AuthGate } from "@/components/general/AuthGate";
import { ACCOUNT_TYPE_AUTHENTICATED } from "@/constants";

export const metadata = {
  title: "Census | Reviews",
};

interface IReviewsPageProps {
  searchParams: Promise<{ timeId?: string }>;
}

// #229: the API decides who reads what
const ReviewsPage = async ({ searchParams }: IReviewsPageProps) => {
  const { timeId } = await searchParams;
  return (
    <AuthGate accountTypeToCheck={ACCOUNT_TYPE_AUTHENTICATED}>
      <Reviews timeId={timeId ? Number(timeId) : undefined} />
    </AuthGate>
  );
};

export default ReviewsPage;
