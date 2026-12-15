import { candidateHubApi } from "@/features/testmanagement/api/candidateHub.api";
import type { PeopleQuery } from "@/features/testmanagement/types/candidateHub";
import { readQuery } from "@/features/testmanagement/utils/candidateHub.utils";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useCallback } from "react";
import { useSearchParams } from "react-router-dom";

const POLL_MS = 30000;

export function useCandidatePeople(
  assessmentId: string,
  options: { enabled: boolean; lockedLinkId?: string },
) {
  const { enabled, lockedLinkId } = options;
  const [params, setParams] = useSearchParams();
  const fromUrl = readQuery(params);
  const query: PeopleQuery = lockedLinkId
    ? { ...fromUrl, linkId: lockedLinkId }
    : fromUrl;

  const peopleQuery = useQuery({
    queryKey: ["candidate-hub", assessmentId, "people", query],
    queryFn: () => candidateHubApi.people(assessmentId, query),
    enabled: Boolean(assessmentId) && enabled,
    placeholderData: keepPreviousData,
    refetchInterval: POLL_MS,
  });

  const changeQuery = useCallback(
    (changes: Partial<PeopleQuery>) => {
      setParams(
        (current) => {
          const next = new URLSearchParams(current);
          const merged = { ...readQuery(current), ...changes };
          const entries: Record<string, string> = {
            q: merged.q.trim(),
            status: merged.status,
            sort: merged.sort === "RECENT" ? "" : merged.sort,
            grading: merged.needsGrading ? "1" : "",
            page: merged.page > 0 ? String(merged.page) : "",
          };
          if (!lockedLinkId) entries.link = merged.linkId;
          for (const [key, value] of Object.entries(entries)) {
            if (value) next.set(key, value);
            else next.delete(key);
          }
          return next;
        },
        { replace: true },
      );
    },
    [setParams, lockedLinkId],
  );

  return { query, peopleQuery, changeQuery };
}
