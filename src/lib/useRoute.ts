import { useCallback, useEffect, useState } from "react";

export const ROUTES = ["today", "challenge", "badges", "leaderboard", "calories", "tracker", "habits", "progress", "together", "goals", "profile", "admin"] as const;
export type Route = (typeof ROUTES)[number];

/** The part of the hash after "#/", split into the page name and its ?query. */
function readHash(): { path: string; query: URLSearchParams } {
  const raw = window.location.hash.replace(/^#\/?/, "");
  const [path, search = ""] = raw.split("?");
  return { path, query: new URLSearchParams(search) };
}

function parse(): Route {
  const { path } = readHash();
  return (ROUTES as readonly string[]).includes(path) ? (path as Route) : "today";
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

/** One ?name=value from the hash, e.g. the person whose profile is open. */
export function useHashParam(name: string): string | null {
  const [value, setValue] = useState<string | null>(() => readHash().query.get(name));

  useEffect(() => {
    const onHash = () => setValue(readHash().query.get(name));
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [name]);

  return value;
}

/** The link that opens a person's profile. */
export function profileHref(userId: string): string {
  return `#/profile?u=${encodeURIComponent(userId)}`;
}
