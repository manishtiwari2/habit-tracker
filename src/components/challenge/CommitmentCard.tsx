import { useEffect, useState } from "react";
import { Check, Pencil, Flag } from "lucide-react";
import type { Level, P30Commitment } from "@/lib/types";
import { useApp, useCurrentProfile, useMyCommitment } from "@/lib/store";
import { COMMITMENT_FIELDS, LEVELS, LEVEL_ORDER, canChangeLevel } from "@/lib/p30";
import { Card, CardContent, CardLabel, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Textarea } from "@/components/ui/field";
import { cn } from "@/lib/utils";

function LevelPicker({
  value,
  onChange,
  currentProfileLevel,
}: {
  value: Level;
  onChange: (l: Level) => void;
  currentProfileLevel: Level;
}) {
  return (
    <div className="grid gap-2 sm:grid-cols-3">
      {LEVEL_ORDER.map((l) => {
        const def = LEVELS[l];
        const selectable = canChangeLevel(currentProfileLevel, l);
        const active = value === l;
        return (
          <button
            key={l}
            type="button"
            disabled={!selectable}
            onClick={() => onChange(l)}
            className={cn(
              "rounded-2xl border p-3 text-left transition-all focus-ring",
              active
                ? "border-primary bg-primary/8 ring-1 ring-inset ring-primary/30"
                : "border-border hover:border-foreground/20",
              !selectable && "cursor-not-allowed opacity-45",
            )}
          >
            <div className="flex items-center justify-between">
              <span className="text-[13.5px] font-bold">{def.label}</span>
              {active ? <Check className="size-4 text-primary" /> : null}
            </div>
            <p className="mt-1 text-[11.5px] leading-snug text-muted-foreground">{def.blurb}</p>
            {!selectable ? (
              <p className="mt-1.5 text-[10.5px] font-medium text-muted-foreground">
                Can't level down
              </p>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

export function CommitmentCard() {
  const me = useCurrentProfile();
  const commitment = useMyCommitment();
  const saveCommitment = useApp((s) => s.saveCommitment);
  const setLevel = useApp((s) => s.setLevel);

  const [editing, setEditing] = useState(!commitment);
  const [level, setLevelState] = useState<Level>(commitment?.level ?? me.level);
  const [skill, setSkill] = useState(commitment?.skill ?? "");
  const [rules, setRules] = useState(commitment?.rules ?? "");
  const [why, setWhy] = useState(commitment?.why ?? "");
  const [day30, setDay30] = useState(commitment?.day30 ?? "");
  const [carry3, setCarry3] = useState(commitment?.carry3 ?? "");
  const [saving, setSaving] = useState(false);

  // Keep the form in sync if the stored commitment changes underneath us.
  useEffect(() => {
    if (commitment && !editing) {
      setLevelState(commitment.level);
      setSkill(commitment.skill);
      setRules(commitment.rules);
      setWhy(commitment.why);
      setDay30(commitment.day30);
      setCarry3(commitment.carry3 ?? "");
    }
  }, [commitment, editing]);

  const canSave = skill.trim().length > 0;

  const save = async () => {
    if (!canSave) return;
    setSaving(true);
    const next: P30Commitment = {
      userId: me.id,
      level,
      skill: skill.trim(),
      rules: rules.trim(),
      why: why.trim(),
      day30: day30.trim(),
      carry3: carry3.trim() || undefined,
      updatedAt: new Date().toISOString(),
    };
    if (level !== me.level) await setLevel(level);
    await saveCommitment(next);
    setSaving(false);
    setEditing(false);
  };

  const fields: Record<string, [string, (v: string) => void]> = {
    skill: [skill, setSkill],
    rules: [rules, setRules],
    why: [why, setWhy],
    day30: [day30, setDay30],
  };

  return (
    <Card>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Flag className="size-4 text-primary" />
            <CardTitle>My Project 30</CardTitle>
            <Badge variant="primary">{LEVELS[me.level].label}</Badge>
          </div>
          {commitment && !editing ? (
            <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
              <Pencil /> Edit
            </Button>
          ) : null}
        </div>

        {editing ? (
          <div className="space-y-4">
            <div className="space-y-2">
              <CardLabel>My level</CardLabel>
              <LevelPicker
                value={level}
                onChange={setLevelState}
                currentProfileLevel={me.level}
              />
            </div>

            {COMMITMENT_FIELDS.map((f) => {
              const [val, setVal] = fields[f.id];
              return (
                <div key={f.id} className="space-y-1.5">
                  <label className="text-[13px] font-medium">{f.label}</label>
                  {f.multiline ? (
                    <Textarea
                      value={val}
                      onChange={(e) => setVal(e.target.value)}
                      placeholder={f.hint}
                    />
                  ) : (
                    <Input
                      value={val}
                      onChange={(e) => setVal(e.target.value)}
                      placeholder={f.hint}
                    />
                  )}
                </div>
              );
            })}

            <div className="space-y-1.5">
              <label className="text-[13px] font-medium">
                The 3 rules I'll carry into 2027
              </label>
              <Textarea
                value={carry3}
                onChange={(e) => setCarry3(e.target.value)}
                placeholder="Filled in on Day 30 — optional for now."
              />
            </div>

            <div className="flex items-center gap-2 pt-1">
              <Button onClick={() => void save()} disabled={!canSave || saving}>
                {saving ? "Saving…" : "Save my commitment"}
              </Button>
              {commitment ? (
                <Button variant="ghost" onClick={() => setEditing(false)} disabled={saving}>
                  Cancel
                </Button>
              ) : null}
            </div>
            {!canSave ? (
              <p className="text-[11.5px] text-muted-foreground">
                Add the skill you're building to save.
              </p>
            ) : null}
          </div>
        ) : commitment ? (
          <div className="space-y-3">
            <Row label="The skill I'm building" value={commitment.skill} />
            <Row label="My 2 personal rules" value={commitment.rules} />
            <Row label="Why I'm doing this" value={commitment.why} />
            <Row label="On Day 30 I want to say…" value={commitment.day30} />
            {commitment.carry3 ? (
              <Row label="Carrying into 2027" value={commitment.carry3} />
            ) : null}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  if (!value) return null;
  return (
    <div className="rounded-xl bg-muted/40 px-3.5 py-2.5">
      <p className="text-[10.5px] font-semibold uppercase tracking-[0.09em] text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 whitespace-pre-wrap text-[13.5px] leading-relaxed">{value}</p>
    </div>
  );
}
