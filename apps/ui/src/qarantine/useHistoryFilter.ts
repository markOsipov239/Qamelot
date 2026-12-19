import { formatSearchChips, parseSearchChips } from "@qamelot/contracts";
import { useEffect, useState } from "react";

import { historyHref, historyParamsFromSearch } from "./historySearch";
import { toggleSearchChip } from "./searchChips";

export function useHistoryFilter({
  projectId,
  search,
  eventId,
  onNavigate,
}: {
  projectId: number;
  search: string;
  eventId?: string;
  onNavigate: (href: string) => void;
}) {
  const urlParams = historyParamsFromSearch(search);
  const [chips, setChips] = useState(() => parseSearchChips(urlParams.q));
  const [days, setDays] = useState(urlParams.days);

  useEffect(() => {
    const next = historyParamsFromSearch(search);
    setChips(parseSearchChips(next.q));
    setDays(next.days);
  }, [search]);

  function apply(nextChips: string[], nextDays = days) {
    setChips(nextChips);
    setDays(nextDays);
    onNavigate(historyHref(projectId, { q: formatSearchChips(nextChips), days: nextDays, eventId }));
  }

  return {
    chips,
    days,
    query: formatSearchChips(chips),
    setChips,
    applyChips: (next: string[]) => apply(next),
    applyDays: (nextDays: number) => apply(chips, nextDays),
    toggleChip: (token: string) => apply(toggleSearchChip(chips, token)),
    href: (nextEventId?: string) =>
      historyHref(projectId, { q: formatSearchChips(chips), days, eventId: nextEventId }),
  };
}
