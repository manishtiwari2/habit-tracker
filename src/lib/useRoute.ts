import { useCallback, useEffect, useState } from "react";

export const ROUTES = ["today", "challenge", "badges", "leaderboard", "calories", "tracker", "habits", "progress", "together", "goals", "admin"] as const;
export type Route = (typeof ROUTES)[number];

function parse(): Route {
  const raw = window.location.hash.replace(/^#\/?/, "");
  return (ROUTES as readonly string[]).includes(raw) ? (raw as Route) : "today";
}

/**
 * A hash router in a dozen lines. Hash rather than history API so the built app
 * works from any static host — including opened straight off disk — without a
 * rewrite rule, and so deep links survive a refresh.
 */
export function useRoute(): [Route, (r: Route) => void] {
  const [route, setRoute] = useState<Route>(parse);

  useEffect(() => {
    const onHash = () => setRoute(parse());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const navigate = useCallback((r: Route) => {
    window.location.hash = `/${r}`;
    // Landing on a new screen should start at the top, as a page navigation would.
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  return [route, navigate];
}
