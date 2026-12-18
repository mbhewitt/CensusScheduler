import { SamplingBag } from "@/app/training/sampling-bag/SamplingBag";

export const metadata = {
  title: "Census | What's in the sampling bag?",
};

// public like the course pages: nothing is saved
const SamplingBagPage = () => <SamplingBag />;

export default SamplingBagPage;
