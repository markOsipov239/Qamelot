import { useCallback, useEffect, useState } from "react";

function readLocation() {
  return { path: window.location.pathname, search: window.location.search };
}

export function usePath() {
  const [location, setLocation] = useState(readLocation);

  useEffect(() => {
    const sync = () => setLocation(readLocation());
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);

  const navigate = useCallback((href: string) => {
    const next = new URL(href, window.location.origin);
    const current = `${window.location.pathname}${window.location.search}`;
    const target = `${next.pathname}${next.search}`;
    if (current !== target) {
      window.history.pushState(null, "", target);
    }
    setLocation({ path: next.pathname, search: next.search });
  }, []);

  return { path: location.path, search: location.search, navigate };
}
