import { useState } from "react";
import { Check, Copy, UtensilsCrossed, PenLine, Sparkles } from "lucide-react";
import { Card, CardContent, CardTitle } from "@/components/ui/card";
import {
  CRAVING_SWAPS,
  FUEL_CUT,
  FUEL_KEEP,
  JOURNAL_QUESTIONS,
  PLAN_PROMPTS,
} from "@/lib/p30";
import { cn } from "@/lib/utils";

type Tab = "fuel" | "journal" | "plans";

const TABS: { id: Tab; label: string; icon: typeof UtensilsCrossed }[] = [
  { id: "fuel", label: "Fuel", icon: UtensilsCrossed },
  { id: "journal", label: "Journal", icon: PenLine },
  { id: "plans", label: "Plan prompts", icon: Sparkles },
];

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={() => {
        void navigator.clipboard?.writeText(text).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        });
      }}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11.5px] font-semibold transition-colors focus-ring",
        copied
          ? "border-[hsl(var(--success)/0.4)] bg-[hsl(var(--success)/0.12)] text-[hsl(var(--success))]"
          : "border-border text-muted-foreground hover:bg-accent hover:text-foreground",
      )}
    >
      {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

export function ReferenceCard() {
  const [tab, setTab] = useState<Tab>("fuel");

  return (
    <Card>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <CardTitle>The playbook</CardTitle>
          <div className="flex items-center gap-1 rounded-full bg-muted/60 p-1">
            {TABS.map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  className={cn(
                    "flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-medium transition-colors focus-ring",
                    tab === t.id
                      ? "bg-background text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Icon className="size-3.5" /> {t.label}
                </button>
              );
            })}
          </div>
        </div>

        {tab === "fuel" ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.09em] text-destructive">
                Cut
              </p>
              <ul className="space-y-1.5">
                {FUEL_CUT.map((f) => (
                  <li key={f} className="flex gap-2 text-[13px] text-muted-foreground">
                    <span aria-hidden="true">✕</span> {f}
                  </li>
                ))}
              </ul>
            </div>
            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.09em] text-[hsl(var(--success))]">
                Keep
              </p>
              <ul className="space-y-1.5">
                {FUEL_KEEP.map((f) => (
                  <li key={f} className="flex gap-2 text-[13px] text-muted-foreground">
                    <span aria-hidden="true">✓</span> {f}
                  </li>
                ))}
              </ul>
            </div>
            <div className="sm:col-span-2 space-y-2 border-t border-border pt-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.09em] text-muted-foreground">
                Craving swaps
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                {CRAVING_SWAPS.map((s) => (
                  <div
                    key={s.instead}
                    className="flex items-center justify-between gap-3 rounded-xl bg-muted/40 px-3 py-2 text-[12.5px]"
                  >
                    <span className="text-muted-foreground line-through">{s.instead}</span>
                    <span className="font-medium">{s.swap}</span>
                  </div>
                ))}
              </div>
              <p className="pt-1 text-[12px] text-muted-foreground">
                Training hard? Don't cut carbs — fuel the work.
              </p>
            </div>
          </div>
        ) : null}

        {tab === "journal" ? (
          <div className="space-y-3">
            <p className="text-[12.5px] text-muted-foreground">
              5–10 minutes, morning or night. Starter level: pick any one. Pen and paper beats an
              app.
            </p>
            <ol className="space-y-2">
              {JOURNAL_QUESTIONS.map((q, i) => (
                <li key={i} className="flex gap-3 rounded-xl bg-muted/40 px-3.5 py-2.5">
                  <span className="grid size-5 shrink-0 place-items-center rounded-full bg-primary/12 text-[11px] font-bold text-primary">
                    {i + 1}
                  </span>
                  <span className="text-[13px] leading-relaxed">{q}</span>
                </li>
              ))}
            </ol>
          </div>
        ) : null}

        {tab === "plans" ? (
          <div className="space-y-3">
            <p className="text-[12.5px] text-muted-foreground">
              Copy a prompt into ChatGPT or Claude to build your 30-day plan.
            </p>
            {PLAN_PROMPTS.map((p) => (
              <div key={p.id} className="rounded-2xl border border-border p-3.5">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[13.5px] font-semibold">{p.title}</span>
                  <CopyButton text={p.body} />
                </div>
                <pre className="mt-2 whitespace-pre-wrap font-sans text-[12px] leading-relaxed text-muted-foreground">
                  {p.body}
                </pre>
              </div>
            ))}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
