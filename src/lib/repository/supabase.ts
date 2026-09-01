import type { AppData, Encouragement, GalleryPhoto, Habit, Mood, PairGoal, UserId } from "../types";
import { getSupabase } from "../supabaseClient";
import type { HabitRepository } from "./index";

/**
 * Supabase adapter. Activated automatically once VITE_SUPABASE_URL and
 * VITE_SUPABASE_ANON_KEY are set — see `supabase/schema.sql` for the tables
 * and the row-level security policies that restrict access to the two accounts.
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

export function createSupabaseRepository(): HabitRepository {
  const sb = getSupabase();

  async function load(): Promise<AppData> {
    const [habits, completions, moods, encouragements, photos, goals] = await Promise.all([
      sb.from("habits").select("*"),
      sb.from("habit_completions").select("*"),
      sb.from("mood_logs").select("*"),
      sb.from("encouragements").select("*").order("created_at", { ascending: false }).limit(50),
      Promise.resolve(
        sb.from("gallery_photos").select("*").order("created_at", { ascending: false }),
      ).catch(() => ({ data: null })),
      Promise.resolve(
        sb.from("pair_goals").select("*").order("created_at", { ascending: false }),
      ).catch(() => ({ data: null })),
    ]);

    return {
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
        toUserId: e.to_user_id,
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
    };
  }

  return {
    name: "supabase",
    load,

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
        to_user_id: e.toUserId,
        kind: e.kind,
        message: e.message,
        habit_id: e.habitId ?? null,
        created_at: e.createdAt,
      });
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

    async updateGoalProgress(goalId: string, currentAmount: number, completed?: boolean, completedBy?: UserId | "both") {
      const updatePayload: any = { current_amount: currentAmount };
      if (completed !== undefined) updatePayload.completed = completed;
      if (completedBy) updatePayload.completed_by = completedBy;
      if (completed) updatePayload.completed_at = new Date().toISOString();

      await sb.from("pair_goals").update(updatePayload).eq("id", goalId);
    },

    subscribe(onChange) {
      let timeoutId: ReturnType<typeof setTimeout> | null = null;
      const debouncedLoad = () => {
        if (timeoutId) clearTimeout(timeoutId);
        timeoutId = setTimeout(() => {
          void load().then(onChange);
        }, 300);
      };

      const channel = sb
        .channel("habit-os-sync")
        .on("postgres_changes", { event: "*", schema: "public" }, debouncedLoad)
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
