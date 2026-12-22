import useSWR from "swr";

import type { IResVolunteerShiftItem } from "@/components/types/volunteers";
import { fetcherGet } from "@/utils/fetcher";

// #404: the server says which of your own shifts you may not drop yourself.
// Pass null for shiftboardId when the signup isn't your own.
export const useIsRemovalBlocked = (
  shiftboardId: null | number,
  timePositionId: number
): boolean => {
  const { data }: { data?: IResVolunteerShiftItem[] } = useSWR(
    shiftboardId ? `/api/volunteers/${shiftboardId}/shifts` : null,
    fetcherGet
  );
  return Boolean(
    data?.find((item) => item.shift.timePositionId === timePositionId)?.shift
      .removalBlocked
  );
};
