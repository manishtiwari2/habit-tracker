import { useCallback, useEffect, useState } from "react";

type Theme = "light" | "dark";
const KEY = "habit-os:theme";

function initial(): Theme {
  // A host that stamps an explicit theme on the root element wins over
  // everything: the viewer has already chosen, and disagreeing with the
  // surrounding chrome looks broken.
  const stamped = document.documentElement.dataset.theme;
  if (stamped === "light" || stamped === "dark") return stamped;

  try {
    const saved = localStorage.getItem(KEY);
    if (saved === "light" || saved === "dark") return saved;
  } catch {
    /* storage blocked — fall through to system preference */
  }
  return window.matchMedia?.("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

export function useTheme(): [Theme, () => void] {
  const [theme, setTheme] = useState<Theme>(initial);

  useEffect(() => {
    const root = document.documentElement;
    // Both classes are set explicitly: `.light` is what lets a chosen light
    // theme beat a dark OS preference in the pre-mount media query above.
    root.classList.toggle("dark", theme === "dark");
    root.classList.toggle("light", theme === "light");
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", theme === "dark" ? "#0B0B0F" : "#FAF9F7");
    try {
      localStorage.setItem(KEY, theme);
    } catch {
      /* not persisted this session */
    }
  }, [theme]);

  const toggle = useCallback(() => setTheme((t) => (t === "dark" ? "light" : "dark")), []);
  return [theme, toggle];
}
