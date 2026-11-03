import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { useApp, useCurrentProfile } from "@/lib/store";
import { LEVELS } from "@/lib/p30";
import { profileHref } from "@/lib/useRoute";
import { Avatar } from "@/components/common/Avatar";
import { Input } from "@/components/ui/field";

/** Everyone in the community, searchable. Tap a person to read their intro. */
export function Directory() {
  const users = useApp((s) => s.data.users);
  const me = useCurrentProfile();
  const [query, setQuery] = useState("");

  const people = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users
      .filter((u) => !q || u.name.toLowerCase().includes(q))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [users, query]);

  return (
    <section aria-label="Community" className="space-y-3">
      <div className="flex items-end justify-between">
        <div>
          <div className="text-[11.5px] font-extrabold uppercase tracking-[0.14em] text-primary">Community</div>
          <h2 className="text-[22px] font-black uppercase leading-none tracking-tight">
            {users.length} {users.length === 1 ? "member" : "members"}
          </h2>
        </div>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by name"
          className="pl-10"
          aria-label="Search members"
        />
      </div>

      <div>
        {people.map((u) => (
          <a
            key={u.id}
            href={profileHref(u.id)}
            className="flex items-center gap-3 border-b border-border px-1 py-3 transition-colors hover:bg-accent/40 focus-ring"
          >
            <Avatar user={u} size={42} />
            <div className="min-w-0 flex-1">
              <div className="truncate text-[14px] font-extrabold">
                {u.name}
                {u.id === me.id ? <span className="text-primary"> · you</span> : null}
              </div>
              <div className="truncate text-[12.5px] text-muted-foreground">
                {u.goal || u.bio || <span className="italic">No intro yet</span>}
              </div>
            </div>
            <span className="shrink-0 text-[11px] font-bold uppercase tracking-[0.08em] text-muted-foreground">
              {LEVELS[u.level].label}
            </span>
          </a>
        ))}
        {people.length === 0 ? (
          <p className="px-3 py-8 text-center text-[13px] text-muted-foreground">Nobody matches that name.</p>
        ) : null}
      </div>
    </section>
  );
}
