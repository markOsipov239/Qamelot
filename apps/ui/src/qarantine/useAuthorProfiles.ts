import type { UserProfile } from "@qamelot/contracts";
import { useQueries } from "@tanstack/react-query";

import { fetchUser } from "../api";

export function useAuthorProfiles(ids: readonly string[]): Record<string, UserProfile> {
  const unique = [...new Set(ids.filter(Boolean))];
  const queries = useQueries({
    queries: unique.map((id) => ({
      queryKey: ["user", id],
      queryFn: () => fetchUser(id),
      retry: false,
    })),
  });
  return Object.fromEntries(
    unique.flatMap((id, index) => {
      const profile = queries[index]?.data;
      return profile ? [[id, profile]] : [];
    }),
  );
}
