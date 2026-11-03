import type { AppData, Baseline, CalorieSettings, CheckIn, Encouragement, FoodEntry, GalleryPhoto, Habit, Mood, P30Commitment, PairGoal, User, UserId } from "../types";
import { getSupabase } from "../supabaseClient";
import { makeUser } from "../utils";
import type { HabitRepository } from "./index";

/**
 * Supabase adapter. Activated automatically once VITE_SUPABASE_URL and
 * VITE_SUPABASE_ANON_KEY are set — see `supabase/schema.sql` for the tables
 * and the row-level security policies. Project 30 is multi-user: profiles are
 * keyed by the Supabase auth UUID and RLS scopes writes to each participant.
 */

type HabitRow = {
  id: string;
  user_id: UserId;
  name: string;
  emoji: string;
  description: string | null;
  category: Habit["category"];
  frequency: Habit["frequency"];
  target_days: number;
  active: boolean;
  sort_order: number;
  created_at: string;
};

const toHabit = (r: HabitRow): Habit => ({
  id: r.id,
  userId: r.user_id,
  name: r.name,
  emoji: r.emoji,
  description: r.description ?? "",
  category: r.category,
  frequency: r.frequency,
  targetDays: r.target_days,
  active: r.active,
  sortOrder: r.sort_order,
  createdAt: r.created_at,
});

const toHabitRow = (h: Habit): HabitRow => ({
  id: h.id,
  user_id: h.userId,
  name: h.name,
  emoji: h.emoji,
  description: h.description,
  category: h.category,
  frequency: h.frequency,
  target_days: h.targetDays,
  active: h.active,
  sort_order: h.sortOrder,
  created_at: h.createdAt,
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const toUser = (r: any): User =>
  makeUser({
    id: r.id,
    name: r.display_name ?? "Participant",
    email: r.email ?? "",
    level: r.level ?? "starter",
    role: r.role ?? "member",
    buddyId: r.buddy_id ?? null,
    joinedAt: r.joined_at ?? new Date().toISOString(),
    avatarUrl: r.avatar_url ?? undefined,
    bio: r.bio ?? undefined,
    goal: r.goal ?? undefined,
    routine: r.routine ?? undefined,
  });

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const toCheckIn = (c: any): CheckIn => ({
  userId: c.user_id,
  date: c.date,
  day: c.day,
  level: c.level,
  badDay: c.bad_day ?? false,
  wins: c.wins ?? {},
  nonNegotiables: c.non_negotiables ?? {},
  winOfDay: c.win_of_day ?? undefined,
  hardestMoment: c.hardest_moment ?? undefined,
  mood: c.mood ?? undefined,
  journal: c.journal ?? undefined,
  // The leaderboard view carries score fields only, so fall back to the date.
  createdAt: c.created_at ?? c.date,
  updatedAt: c.updated_at ?? c.date,
});

const PAGE = 1000;

export function createSupabaseRepository(): HabitRepository {
  const sb = getSupabase();

  /** Reads a whole table or view; Supabase returns at most 1000 rows per request. */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  async function fetchAll(table: string, orderA: string, orderB: string): Promise<any[]> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rows: any[] = [];
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await sb
        .from(table)
        .select("*")
        .order(orderA)
        .order(orderB)
        .range(from, from + PAGE - 1);
      if (error) throw new Error(error.message);
      rows.push(...(data ?? []));
      if (!data || data.length < PAGE) break;
    }
    return rows;
  }

  /**
   * Everyone's check-ins for scoring. Your own rows (every row, if you are an
   * admin) come from `check_ins` in full. Other members come from the
   * `leaderboard_checkins` view, which has no journal or notes.
   */
  async function loadCheckIns(): Promise<{ data: CheckIn[] | null }> {
    try {
      const [own, board] = await Promise.all([
        fetchAll("check_ins", "user_id", "date"),
        fetchAll("leaderboard_checkins", "user_id", "date").catch(() => []),
      ]);
      const byKey = new Map<string, CheckIn>();
      for (const r of board) byKey.set(`${r.user_id}|${r.date}`, toCheckIn(r));
      for (const r of own) byKey.set(`${r.user_id}|${r.date}`, toCheckIn(r));
      return { data: [...byKey.values()] };
    } catch {
      return { data: null };
    }
  }

  async function load(): Promise<AppData> {
    // Only the last 35 days of the food log are needed (a week chart plus slack).
    const foodSince = new Date(Date.now() - 35 * 86_400_000).toISOString().slice(0, 10);
    const [profiles, habits, completions, moods, encouragements, photos, goals, checkIns, commitments, baselines, foodLogs, calorieSettings] = await Promise.all([
      sb.from("public_profiles").select("*"),
      fetchAll("habits", "user_id", "id").then((data) => ({ data })).catch(() => ({ data: null })),
      fetchAll("habit_completions", "habit_id", "date").then((data) => ({ data })).catch(() => ({ data: null })),
      sb.from("mood_logs").select("*"),
      sb.from("encouragements").select("*").order("created_at", { ascending: false }).limit(100),
      Promise.resolve(
        sb.from("gallery_photos").select("*").order("created_at", { ascending: false }),
      ).catch(() => ({ data: null })),
      Promise.resolve(
        sb.from("pair_goals").select("*").order("created_at", { ascending: false }),
      ).catch(() => ({ data: null })),
      loadCheckIns(),
      Promise.resolve(sb.from("commitments").select("*")).catch(() => ({ data: null })),
      Promise.resolve(sb.from("baselines").select("*")).catch(() => ({ data: null })),
      // These two tables arrive with the calorie-tracker migration; until it is
      // applied the reads fail and the tracker simply starts empty.
      Promise.resolve(
        sb.from("food_logs").select("*").gte("date", foodSince).order("created_at", { ascending: true }).limit(2000),
      ).catch(() => ({ data: null })),
      Promise.resolve(sb.from("calorie_settings").select("*")).catch(() => ({ data: null })),
    ]);

    return {
      users: (profiles.data ?? []).map(toUser),
      habits: (habits.data ?? []).map(toHabit),
      completions: (completions.data ?? []).map((c: any) => ({
        habitId: c.habit_id,
        userId: c.user_id,
        date: c.date,
      })),
      moods: (moods.data ?? []).map((m: any) => ({
        userId: m.user_id,
        date: m.date,
        mood: m.mood,
        note: m.note ?? undefined,
      })),
      encouragements: (encouragements.data ?? []).map((e: any) => ({
        id: e.id,
        fromUserId: e.from_user_id,
        toUserId: e.to_user_id ?? null,
        kind: e.kind,
        message: e.message,
        createdAt: e.created_at,
        habitId: e.habit_id ?? undefined,
      })),
      photos: (photos?.data ?? []).map((p: any) => ({
        id: p.id,
        userId: p.user_id,
        url: p.url,
        caption: p.caption ?? undefined,
        createdAt: p.created_at,
      })),
      goals: (goals?.data ?? []).map((g: any) => ({
        id: g.id,
        userId: g.user_id ?? undefined,
        title: g.title,
        description: g.description ?? undefined,
        category: g.category,
        targetDate: g.target_date ?? undefined,
        completed: g.completed ?? false,
        completedBy: g.completed_by ?? undefined,
        completedAt: g.completed_at ?? undefined,
        targetAmount: g.target_amount ?? undefined,
        currentAmount: g.current_amount ?? undefined,
        unit: g.unit ?? undefined,
      })),
      checkIns: checkIns.data ?? [],
      commitments: Object.fromEntries(
        (commitments?.data ?? []).map((c: any) => [
          c.user_id,
          {
            userId: c.user_id,
            level: c.level,
            skill: c.skill ?? "",
            rules: c.rules ?? "",
            why: c.why ?? "",
            day30: c.day30 ?? "",
            carry3: c.carry3 ?? undefined,
            updatedAt: c.updated_at,
          } satisfies P30Commitment,
        ]),
      ),
      baselines: (baselines?.data ?? []).map((b: any) => ({
        userId: b.user_id,
        phase: b.phase,
        values: b.values ?? {},
        updatedAt: b.updated_at,
      })),
      foodLogs: (foodLogs?.data ?? []).map(
        (f: any): FoodEntry => ({
          id: f.id,
          userId: f.user_id,
          date: f.date,
          meal: f.meal,
          name: f.name,
          calories: f.calories,
          createdAt: f.created_at,
        }),
      ),
      calorieSettings: Object.fromEntries(
        (calorieSettings?.data ?? []).map((s: any) => [
          s.user_id,
          {
            userId: s.user_id,
            sex: s.sex,
            age: s.age,
            heightCm: Number(s.height_cm),
            weightKg: Number(s.weight_kg),
            activity: s.activity,
            goal: s.goal,
            updatedAt: s.updated_at,
          } satisfies CalorieSettings,
        ]),
      ),
    };
  }

  return {
    name: "supabase",
    load,

    async upsertProfile(user: User) {
      // `role` is intentionally not writable here — only an admin (enforced by
      // RLS) may change it, via adminUpdateUser below.
      // The intro fields are only sent when they are set, so an update that does
      // not know about them (and a database that has not been migrated yet)
      // can never wipe or trip over them. An empty string clears a field.
      const optional: Record<string, unknown> = {};
      if (user.avatarUrl !== undefined) optional.avatar_url = user.avatarUrl || null;
      if (user.bio !== undefined) optional.bio = user.bio || null;
      if (user.goal !== undefined) optional.goal = user.goal || null;
      if (user.routine !== undefined) optional.routine = Object.keys(user.routine).length ? user.routine : null;

      const { error } = await sb.from("profiles").update({
        display_name: user.name,
        level: user.level,
        buddy_id: user.buddyId ?? null,
        ...optional,
      }).eq("id", user.id);
      // Throwing lets the store roll back the on-screen change.
      if (error) throw new Error(error.message);
    },

    async uploadAvatar(userId: UserId, image: Blob) {
      // A new file name each time, so a changed picture is never served from cache.
      const path = `${userId}/avatar-${Date.now()}.jpg`;
      const bucket = sb.storage.from("avatars");
      const { error } = await bucket.upload(path, image, { contentType: "image/jpeg", cacheControl: "31536000" });
      if (error) throw new Error(error.message);

      // Tidy up older pictures. Best effort: a leftover file is harmless.
      try {
        const { data: files } = await bucket.list(userId);
        const old = (files ?? []).map((f) => `${userId}/${f.name}`).filter((p) => p !== path);
        if (old.length) await bucket.remove(old);
      } catch {
        /* ignore */
      }
      return bucket.getPublicUrl(path).data.publicUrl;
    },

    async adminUpdateUser(user: User) {
      // Writes role too. RLS (`profiles_update`) and the
      // `prevent_role_escalation` trigger both reject this for non-admins, so
      // the caller's optimistic edit rolls back on the thrown error.
      const { error } = await sb.from("profiles").update({
        display_name: user.name,
        level: user.level,
        buddy_id: user.buddyId ?? null,
        role: user.role,
      }).eq("id", user.id);
      if (error) throw new Error(error.message);
    },

    async toggleCompletion(userId, habitId, date, next) {
      if (next) {
        await sb
          .from("habit_completions")
          .upsert({ habit_id: habitId, user_id: userId, date }, { onConflict: "habit_id,date" });
      } else {
        await sb.from("habit_completions").delete().match({ habit_id: habitId, date, user_id: userId });
      }
    },

    async setDayCompletions(userId, habitIds, date, next) {
      if (!habitIds.length) return;
      if (next) {
        await sb
          .from("habit_completions")
          .upsert(
            habitIds.map((habit_id) => ({ habit_id, user_id: userId, date })),
            { onConflict: "habit_id,date" },
          );
      } else {
        await sb.from("habit_completions").delete().in("habit_id", habitIds).eq("date", date).eq("user_id", userId);
      }
    },

    async upsertHabit(habit) {
      await sb.from("habits").upsert(toHabitRow(habit));
    },

    async deleteHabit(habitId) {
      // habit_completions has ON DELETE CASCADE, so one delete is enough.
      await sb.from("habits").delete().eq("id", habitId);
    },

    async reorderHabits(habits) {
      await sb.from("habits").upsert(habits.map((h, i) => toHabitRow({ ...h, sortOrder: i })));
    },

    async setMood(userId, date, mood: Mood) {
      await sb
        .from("mood_logs")
        .upsert({ user_id: userId, date, mood }, { onConflict: "user_id,date" });
    },

    async addEncouragement(e: Encouragement) {
      await sb.from("encouragements").insert({
        id: e.id,
        from_user_id: e.fromUserId,
        to_user_id: e.toUserId ?? null,
        kind: e.kind,
        message: e.message,
        habit_id: e.habitId ?? null,
        created_at: e.createdAt,
      });
    },

    async deleteEncouragement(id: string) {
      // `encouragements_delete` RLS lets only admins delete any row.
      const { error } = await sb.from("encouragements").delete().eq("id", id);
      if (error) throw new Error(error.message);
    },

    async addPhoto(photo: GalleryPhoto) {
      let finalUrl = photo.url;

      // Upload base64 image data to Supabase Storage bucket 'gallery'
      if (photo.url.startsWith("data:image/")) {
        try {
          const parts = photo.url.split(",");
          const mimeMatch = parts[0].match(/:(.*?);/);
          const mimeType = mimeMatch ? mimeMatch[1] : "image/jpeg";
          const bstr = atob(parts[1]);
          let n = bstr.length;
          const u8arr = new Uint8Array(n);
          while (n--) {
            u8arr[n] = bstr.charCodeAt(n);
          }
          const blob = new Blob([u8arr], { type: mimeType });
          const ext = mimeType.split("/")[1] || "jpeg";
          const filePath = `${photo.userId}/${photo.id}.${ext}`;

          const { data: uploadData, error: uploadErr } = await sb.storage
            .from("gallery")
            .upload(filePath, blob, { contentType: mimeType, upsert: true });

          if (uploadErr) {
            console.warn("Supabase Storage upload warning:", uploadErr.message);
          } else if (uploadData) {
            const { data: publicUrlData } = sb.storage.from("gallery").getPublicUrl(filePath);
            if (publicUrlData?.publicUrl) {
              finalUrl = publicUrlData.publicUrl;
            }
          }
        } catch (err) {
          console.warn("Failed to upload image blob to Supabase storage, saving URL", err);
        }
      }

      const { error: dbErr } = await sb.from("gallery_photos").insert({
        id: photo.id,
        user_id: photo.userId,
        url: finalUrl,
        caption: photo.caption ?? null,
        created_at: photo.createdAt,
      });

      if (dbErr) {
        console.error("Failed to insert photo record to gallery_photos table:", dbErr.message);
      }
    },

    async deletePhoto(photoId: string) {
      const { data } = await sb
        .from("gallery_photos")
        .select("url, user_id")
        .eq("id", photoId)
        .maybeSingle();

      await sb.from("gallery_photos").delete().eq("id", photoId);

      if (data?.url && data.url.includes("/storage/v1/object/public/gallery/")) {
        const path = data.url.split("/storage/v1/object/public/gallery/")[1];
        if (path) {
          await sb.storage.from("gallery").remove([path]);
        }
      }
    },

    async upsertGoal(goal: PairGoal) {
      await sb.from("pair_goals").upsert({
        id: goal.id,
        user_id: goal.userId ?? null,
        title: goal.title,
        description: goal.description ?? null,
        category: goal.category,
        target_date: goal.targetDate ?? null,
        completed: goal.completed,
        completed_by: goal.completedBy ?? null,
        completed_at: goal.completedAt ?? null,
        target_amount: goal.targetAmount ?? null,
        current_amount: goal.currentAmount ?? null,
        unit: goal.unit ?? null,
      });
    },

    async deleteGoal(goalId: string) {
      await sb.from("pair_goals").delete().eq("id", goalId);
    },

    async updateGoalProgress(goalId: string, currentAmount: number, completed?: boolean, completedBy?: UserId) {
      const updatePayload: any = { current_amount: currentAmount };
      if (completed !== undefined) updatePayload.completed = completed;
      if (completedBy) updatePayload.completed_by = completedBy;
      if (completed) updatePayload.completed_at = new Date().toISOString();

      await sb.from("pair_goals").update(updatePayload).eq("id", goalId);
    },

    async upsertCheckIn(c: CheckIn) {
      await sb.from("check_ins").upsert(
        {
          user_id: c.userId,
          date: c.date,
          day: c.day,
          level: c.level,
          bad_day: c.badDay,
          wins: c.wins,
          non_negotiables: c.nonNegotiables,
          win_of_day: c.winOfDay ?? null,
          hardest_moment: c.hardestMoment ?? null,
          mood: c.mood ?? null,
          journal: c.journal ?? null,
          created_at: c.createdAt,
          updated_at: c.updatedAt,
        },
        { onConflict: "user_id,date" },
      );
    },

    async upsertCommitment(c: P30Commitment) {
      await sb.from("commitments").upsert(
        {
          user_id: c.userId,
          level: c.level,
          skill: c.skill,
          rules: c.rules,
          why: c.why,
          day30: c.day30,
          carry3: c.carry3 ?? null,
          updated_at: c.updatedAt,
        },
        { onConflict: "user_id" },
      );
    },

    async upsertBaseline(b: Baseline) {
      await sb.from("baselines").upsert(
        {
          user_id: b.userId,
          phase: b.phase,
          values: b.values,
          updated_at: b.updatedAt,
        },
        { onConflict: "user_id,phase" },
      );
    },

    // The calorie writes throw on failure so the store can roll back its
    // optimistic update (for example when the migration has not been applied).
    async addFoodEntry(e: FoodEntry) {
      const { error } = await sb.from("food_logs").insert({
        id: e.id,
        user_id: e.userId,
        date: e.date,
        meal: e.meal,
        name: e.name,
        calories: e.calories,
        created_at: e.createdAt,
      });
      if (error) throw new Error(error.message);
    },

    async deleteFoodEntry(entryId: string) {
      const { error } = await sb.from("food_logs").delete().eq("id", entryId);
      if (error) throw new Error(error.message);
    },

    async upsertCalorieSettings(s: CalorieSettings) {
      const { error } = await sb.from("calorie_settings").upsert({
        user_id: s.userId,
        sex: s.sex,
        age: s.age,
        height_cm: s.heightCm,
        weight_kg: s.weightKg,
        activity: s.activity,
        goal: s.goal,
        updated_at: s.updatedAt,
      });
      if (error) throw new Error(error.message);
    },

    subscribe(onChange) {
      // A full reload reads every table (and the whole leaderboard), and with
      // ~200 people one cheer in the feed wakes every open tab. So reload at
      // most once every 5 seconds, however many changes arrive.
      const MIN_GAP_MS = 5000;
      let timeoutId: ReturnType<typeof setTimeout> | null = null;
      let lastLoad = 0;
      const throttledLoad = () => {
        if (timeoutId) return;
        const wait = Math.max(500, lastLoad + MIN_GAP_MS - Date.now());
        timeoutId = setTimeout(() => {
          timeoutId = null;
          lastLoad = Date.now();
          load().then(onChange).catch((e) => console.error("Sync reload failed", e));
        }, wait);
      };

      const channel = sb
        .channel("habit-os-sync")
        .on("postgres_changes", { event: "*", schema: "public" }, throttledLoad)
        .subscribe();

      return () => {
        if (timeoutId) clearTimeout(timeoutId);
        void sb.removeChannel(channel);
      };
    },

    async reset() {
      throw new Error("Reset is disabled against the hosted database.");
    },
  };
}
