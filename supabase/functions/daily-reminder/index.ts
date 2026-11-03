// Project 30 — nightly cohort reminder.
//
// At 10:15 PM IST the pg_cron job in supabase/cron.sql calls this function.
// Everyone who has not logged today's check-in yet gets a personal email with
// their streak on the line; the cohort admin gets a one-line WhatsApp digest
// (optional — only if the CallMeBot secrets are set).
//
// Deploy:  supabase functions deploy daily-reminder
// Secrets: supabase secrets set RESEND_API_KEY=... RESEND_FROM=...

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const P30_START = "2026-11-01";
const CHALLENGE_LENGTH = 30;
/** Mirrors `isClean` in src/lib/scoring.ts — all five pillars ticked. */
const PILLARS = ["body", "fuel", "mind", "build", "document"] as const;

const isoTodayIST = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

function shiftISO(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Day 1..length of the challenge, or null outside the window. */
function challengeDay(iso: string, start: string, length: number): number | null {
  const diff = Math.round(
    (new Date(`${iso}T00:00:00Z`).getTime() - new Date(`${start}T00:00:00Z`).getTime()) / 86_400_000,
  );
  return diff >= 0 && diff < length ? diff + 1 : null;
}

/** Names are user input and go into HTML, so escape them. */
const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const isClean = (wins: Record<string, boolean> | null) =>
  !!wins && PILLARS.every((p) => wins[p] === true);

/**
 * Consecutive clean days ending today (an unchecked today does not break the
 * run — same rule as the app) or yesterday if today isn't logged yet.
 */
function currentStreak(cleanDays: Set<string>, today: string): number {
  let cursor = cleanDays.has(today) ? today : shiftISO(today, -1);
  let streak = 0;
  while (cleanDays.has(cursor)) {
    streak++;
    cursor = shiftISO(cursor, -1);
  }
  return streak;
}

function emailHtml(
  name: string,
  day: number | null,
  length: number,
  streak: number,
  today: string,
  appUrl?: string,
): string {
  const headline = day ? `Day ${day} of ${length}` : today;
  const streakLine =
    streak > 0
      ? `<p style="color:#f8fafc;font-size:16px;margin:0 0 18px;">🔥 You're on a <strong>${streak}-day</strong> streak. One log keeps it alive.</p>`
      : `<p style="color:#f8fafc;font-size:16px;margin:0 0 18px;">Today's grid is still empty. Five wins, then you're done for the day.</p>`;

  return `
    <div style="font-family:Inter,Arial,sans-serif;padding:24px;background:#0f172a;color:#f8fafc;border-radius:12px;max-width:560px;">
      <h2 style="color:#8B7BF0;margin:0 0 4px;">Project 30</h2>
      <p style="color:#94a3b8;font-size:13px;margin:0 0 18px;">${headline}</p>
      <p style="color:#f8fafc;font-size:16px;margin:0 0 8px;">Hi ${escapeHtml(name)},</p>
      ${streakLine}
      <p style="color:#94a3b8;font-size:14px;margin:0 0 18px;">
        Body · Fuel · Mind · Build · Document. It takes four minutes and it's the
        only record that counts.
      </p>
      ${appUrl
        ? `<a href="${appUrl}/#/challenge"
         style="display:inline-block;background:#8B7BF0;color:#fff;text-decoration:none;padding:12px 20px;border-radius:10px;font-weight:600;">
        Log today's check-in
      </a>`
        : ""}
      <p style="color:#64748b;font-size:12px;margin:22px 0 0;">
        A bad day still counts if you did the Starter minimum — the app has a checkbox for it.
      </p>
    </div>`;
}

Deno.serve(async (req) => {
  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
    if (!supabaseUrl || !serviceKey) {
      return new Response(JSON.stringify({ error: "Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY" }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      });
    }

    // Service-role client: this runs server-side and must read every profile.
    const supabase = createClient(supabaseUrl, serviceKey);
    const today = isoTodayIST();

    // Start date and length live in the database (public.challenge_settings),
    // so moving the cohort start needs no redeploy.
    const { data: settings } = await supabase
      .from("challenge_settings")
      .select("start_date, length_days")
      .maybeSingle();
    const start: string = settings?.start_date ?? P30_START;
    const length: number = settings?.length_days ?? CHALLENGE_LENGTH;
    const day = challengeDay(today, start, length);

    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, email, display_name, level, banned")
      .eq("banned", false)
      .limit(5000);

    // Supabase returns at most 1000 rows per request, and ~200 people x 30 days
    // is far more, so page through. A truncated list would email people who
    // already checked in.
    const checkIns: { user_id: string; date: string; wins: unknown }[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase
        .from("check_ins")
        .select("user_id, date, wins")
        .gte("date", shiftISO(today, -length))
        .lte("date", today)
        .order("user_id")
        .order("date")
        .range(from, from + 999);
      if (error) throw new Error(`check_ins read failed: ${error.message}`);
      checkIns.push(...(data ?? []));
      if (!data || data.length < 1000) break;
    }

    const byUser = new Map<string, Set<string>>();
    for (const c of checkIns) {
      if (!isClean(c.wins as Record<string, boolean>)) continue;
      const set = byUser.get(c.user_id) ?? new Set<string>();
      set.add(c.date);
      byUser.set(c.user_id, set);
    }

    const missing = (profiles || [])
      .filter((p) => p.email && !byUser.get(p.id)?.has(today))
      .map((p) => ({
        id: p.id as string,
        email: p.email as string,
        name: (p.display_name || "Participant").split(" ")[0],
        streak: currentStreak(byUser.get(p.id) ?? new Set<string>(), today),
      }));

    const results = { emails: "not_configured", adminDigest: false } as Record<string, unknown>;

    const resendKey = Deno.env.get("RESEND_API_KEY");
    // No reminders before Day 1 or after the last day.
    if (resendKey && missing.length && day) {
      const from = Deno.env.get("RESEND_FROM") || "Project 30 <onboarding@resend.dev>";
      const appUrl = Deno.env.get("APP_URL")?.replace(/\/$/, "");
      const label = `Day ${day} of ${length}`;

      // Resend accepts up to 100 messages per batch call.
      const payloads = missing.map((m) => ({
        from,
        to: [m.email],
        subject: `Project 30 · ${label} — your log is still open`,
        html: emailHtml(m.name, day, length, m.streak, today, appUrl),
      }));

      let sent = 0;
      let failed = 0;
      for (let i = 0; i < payloads.length; i += 100) {
        const res = await fetch("https://api.resend.com/emails/batch", {
          method: "POST",
          headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
          body: JSON.stringify(payloads.slice(i, i + 100)),
        });
        if (res.ok) sent += Math.min(100, payloads.length - i);
        else {
          console.error("Resend batch failed", res.status, await res.text());
          failed += Math.min(100, payloads.length - i);
        }
      }
      results.emails = { sent, failed, total: payloads.length };
    }

    // Optional: a single WhatsApp line to the cohort admin.
    const phone = Deno.env.get("MANISH_PHONE");
    const callmebotKey = Deno.env.get("MANISH_CALLMEBOT_API_KEY");
    if (phone && callmebotKey) {
      const total = (profiles || []).length;
      const done = total - missing.length;
      const pct = total ? Math.round((done / total) * 100) : 0;
      const text = `Project 30 — ${day ? `Day ${day}` : today}: ${done}/${total} checked in (${pct}%). Still open: ${
        missing.slice(0, 8).map((m) => m.name).join(", ") || "nobody"
      }${missing.length > 8 ? ` +${missing.length - 8} more` : ""}`;
      const res = await fetch(
        `https://api.callmebot.com/whatsapp.php?phone=${encodeURIComponent(phone)}&text=${encodeURIComponent(
          text,
        )}&apikey=${encodeURIComponent(callmebotKey)}`,
      );
      results.adminDigest = res.ok;
    }

    return new Response(
      JSON.stringify({ success: true, date: today, day, cohort: (profiles || []).length, missing: missing.length, results }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("daily-reminder failed:", message);
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
});
