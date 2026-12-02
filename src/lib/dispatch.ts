import "server-only";
import * as webpush from "web-push";
import { Resend } from "resend";
import { createAdminClient } from "@/lib/supabase/admin";

type Delivery = { id: string; channel: "push" | "email"; attempts: number; notification_id: string };
type Note = { id: string; user_id: string; title_en: string; title_sv: string; body_en: string; body_sv: string; url: string };

const MAX_ATTEMPTS = 3;

function stockholmHour() {
  return Number(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone: "Europe/Stockholm" }).format(new Date()));
}

/** Sends queued push and email messages. Called every few minutes by the cron route. */
export async function dispatchQueued() {
  const db = createAdminClient();
  const { data: queued } = await db.from("notification_deliveries").select("id, channel, attempts, notification_id").eq("status", "queued").order("created_at").limit(100);
  const items = (queued ?? []) as Delivery[];
  const result = { sent: 0, failed: 0, skipped: 0, waiting: 0 };
  if (!items.length) return result;

  const vapidPublic = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY, vapidPrivate = process.env.VAPID_PRIVATE_KEY;
  const pushReady = Boolean(vapidPublic && vapidPrivate);
  if (pushReady) webpush.setVapidDetails(process.env.VAPID_SUBJECT ?? "mailto:styrelsen@example.se", vapidPublic!, vapidPrivate!);
  const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;
  const quiet = stockholmHour() >= 22 || stockholmHour() < 7;

  const ids = items.map((i) => i.notification_id);
  const { data: notes } = await db.from("notifications").select("id, user_id, title_en, title_sv, body_en, body_sv, url").in("id", ids);
  const noteMap = new Map(((notes ?? []) as Note[]).map((n) => [n.id, n]));
  const userIds = Array.from(new Set(((notes ?? []) as Note[]).map((n) => n.user_id)));
  const [{ data: profiles }, { data: prefs }, { data: subs }] = await Promise.all([
    db.from("profiles").select("id, email, language").in("id", userIds),
    db.from("notification_preferences").select("user_id, quiet_hours").in("user_id", userIds),
    db.from("push_subscriptions").select("id, user_id, endpoint, p256dh, auth").in("user_id", userIds),
  ]);

  const mark = (id: string, status: string, extra: Record<string, unknown> = {}) =>
    db.from("notification_deliveries").update({ status, ...extra }).eq("id", id);

  for (const d of items) {
    const n = noteMap.get(d.notification_id);
    const profile = profiles?.find((p) => p.id === n?.user_id);
    if (!n || !profile) { await mark(d.id, "skipped"); result.skipped++; continue; }
    const sv = profile.language === "sv";
    const title = sv ? n.title_sv : n.title_en, body = sv ? n.body_sv : n.body_en;
    try {
      if (d.channel === "push") {
        if (!pushReady) { await mark(d.id, "skipped", { error: "Push not configured" }); result.skipped++; continue; }
        const wantsQuiet = prefs?.find((p) => p.user_id === n.user_id)?.quiet_hours ?? true;
        if (quiet && wantsQuiet) { result.waiting++; continue; } // stays queued until the morning
        const mine = (subs ?? []).filter((s) => s.user_id === n.user_id);
        if (!mine.length) { await mark(d.id, "skipped", { error: "No device" }); result.skipped++; continue; }
        let ok = 0;
        for (const s of mine) {
          try {
            await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify({ title, body, url: n.url }));
            ok++;
          } catch (e) {
            const code = (e as { statusCode?: number }).statusCode;
            if (code === 404 || code === 410) await db.from("push_subscriptions").delete().eq("id", s.id);
          }
        }
        await mark(d.id, ok ? "sent" : "failed", { sent_at: new Date().toISOString(), attempts: d.attempts + 1 });
        if (ok) result.sent++; else result.failed++;
      } else {
        if (!resend || !profile.email) { await mark(d.id, "skipped", { error: "Email not configured" }); result.skipped++; continue; }
        const { error } = await resend.emails.send({
          from: process.env.EMAIL_FROM ?? "Resident Hub <onboarding@resend.dev>",
          to: profile.email, subject: title,
          text: `${body}\n\n${process.env.NEXT_PUBLIC_APP_URL ?? ""}${n.url}`,
        });
        if (error) throw new Error(error.message);
        await mark(d.id, "sent", { sent_at: new Date().toISOString(), attempts: d.attempts + 1 });
        result.sent++;
      }
    } catch (e) {
      const attempts = d.attempts + 1;
      await mark(d.id, attempts >= MAX_ATTEMPTS ? "failed" : "queued", { attempts, error: String((e as Error).message).slice(0, 300) });
      result.failed++;
    }
  }
  return result;
}
