import { useEffect, useState } from "react";

const TOKENS = [
  "primary",
  "grid",
  "axis",
  "muted-foreground",
  "card",
  "border",
  "success",
  "u-manish",
  "u-anuradha",
] as const;
type Token = (typeof TOKENS)[number];

export type ChartTheme = Record<Token, string> & { isDark: boolean };

function read(): ChartTheme {
  const cs = getComputedStyle(document.documentElement);
  const out = {} as ChartTheme;
  for (const t of TOKENS) {
    const raw = cs.getPropertyValue(`--${t}`).trim();
    out[t] = raw ? `hsl(${raw})` : "currentColor";
  }
  out.isDark = document.documentElement.classList.contains("dark");
  return out;
}

/**
 * Recharts wants concrete colour strings, not `var(--x)` — presentation
 * attributes carrying a custom property are unreliable across engines. So we
 * resolve the tokens once and re-resolve whenever the theme class flips.
 */
export function useChartTheme(): ChartTheme {
  const [theme, setTheme] = useState<ChartTheme>(read);

  useEffect(() => {
    const observer = new MutationObserver(() => setTheme(read()));
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);

  return theme;
}

/** Build a translucent variant of a resolved `hsl(h s% l%)` string. */
export function alpha(hsl: string, a: number): string {
  return hsl.replace(/^hsl\((.*)\)$/, (_, inner) => `hsl(${inner} / ${a})`);
}
