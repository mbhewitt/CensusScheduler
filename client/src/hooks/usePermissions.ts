import useSWR from "swr";

import type { Permission } from "@/lib/permissions.logic";
import { fetcherGet } from "@/utils/fetcher";

// what the signed-in user may do in general (#940); undefined while loading
export const usePermissions = (enabled = true) => {
  const { data } = useSWR<{
    permissions: Permission[];
    seesFormResults: boolean;
  }>(enabled ? "/api/permissions/me" : null, fetcherGet);
  return (
    data &&
    new Set<Permission | "form_results">([
      ...data.permissions,
      ...(data.seesFormResults ? (["form_results"] as const) : []),
    ])
  );
};
