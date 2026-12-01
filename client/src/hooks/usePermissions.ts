import useSWR from "swr";

import type { Permission } from "@/lib/permissions.logic";
import { fetcherGet } from "@/utils/fetcher";

// what the signed-in user may do in general (#940); undefined while loading
export const usePermissions = (enabled = true) => {
  const { data } = useSWR<{ permissions: Permission[] }>(
    enabled ? "/api/permissions/me" : null,
    fetcherGet
  );
  return data && new Set(data.permissions);
};
