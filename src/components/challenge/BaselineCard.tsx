import { useEffect, useState } from "react";
import { Ruler } from "lucide-react";
import type { BaselinePhase } from "@/lib/types";
import { useApp, useCurrentProfile, useMyBaseline } from "@/lib/store";
import { DAY0_FIELDS } from "@/lib/p30";
import { Card, CardContent, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { cn } from "@/lib/utils";

type Values = Record<string, string>;

export function BaselineCard() {
  const me = useCurrentProfile();
  const day0 = useMyBaseline("day0");
  const day30 = useMyBaseline("day30");
  const saveBaseline = useApp((s) => s.saveBaseline);

  const [d0, setD0] = useState<Values>(day0?.values ?? {});
  const [d30, setD30] = useState<Values>(day30?.values ?? {});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (day0) setD0(day0.values);
  }, [day0]);
  useEffect(() => {
    if (day30) setD30(day30.values);
  }, [day30]);

  const save = async () => {
    setSaving(true);
    const now = new Date().toISOString();
    await saveBaseline({ userId: me.id, phase: "day0" as BaselinePhase, values: d0, updatedAt: now });
    await saveBaseline({ userId: me.id, phase: "day30" as BaselinePhase, values: d30, updatedAt: now });
    setSaving(false);
  };

  const cell = (phase: "day0" | "day30", id: string) => {
    const [vals, setVals] = phase === "day0" ? [d0, setD0] : [d30, setD30];
    return (
      <Input
        value={vals[id] ?? ""}
        onChange={(e) => setVals({ ...vals, [id]: e.target.value })}
        placeholder="—"
        className="h-9 text-[13px]"
      />
    );
  };

  return (
    <Card>
      <CardContent className="space-y-4">
        <div className="flex items-center gap-2">
          <Ruler className="size-4 text-primary" />
          <CardTitle>Day 0 → Day 30</CardTitle>
        </div>
        <p className="text-[12.5px] text-muted-foreground">
          Measure before Day 1, then again on Day 30. Keep it private if you want — the point is to
          see the difference yourself. Pick the fitness tests that suit your level.
        </p>

        <div className="overflow-hidden rounded-2xl border border-border">
          <div className="grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)] gap-2 border-b border-border bg-muted/50 px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.07em] text-muted-foreground">
            <span>Measure</span>
            <span>Day 0</span>
            <span>Day 30</span>
          </div>
          {DAY0_FIELDS.map((f, i) => (
            <div
              key={f.id}
              className={cn(
                "grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)] items-center gap-2 px-3 py-2",
                i % 2 === 1 && "bg-muted/20",
              )}
            >
              <span className="text-[12.5px] font-medium">
                {f.label}
                {f.unit ? (
                  <span className="ml-1 text-[11px] text-muted-foreground">({f.unit})</span>
                ) : null}
              </span>
              {cell("day0", f.id)}
              {cell("day30", f.id)}
            </div>
          ))}
        </div>

        <Button onClick={() => void save()} disabled={saving} size="sm">
          {saving ? "Saving…" : "Save measurements"}
        </Button>
      </CardContent>
    </Card>
  );
}
