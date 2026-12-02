"use server";
import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { errorKey } from "@/lib/errors";
import type { ActionState } from "@/components/ui/ActionForm";

async function user() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return { supabase, user: user! };
}

export async function updateAccount(_: ActionState, formData: FormData): Promise<ActionState> {
  const full_name = String(formData.get("full_name") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim() || null;
  if (full_name.length < 2) return { ok: false, error: "ERR_NAME" };
  const { supabase, user: u } = await user();
  const { error } = await supabase.from("profiles").update({
    full_name, phone, show_in_directory: formData.get("show_in_directory") === "on",
  }).eq("id", u.id);
  if (error) return { ok: false, error: errorKey(error.message) };
  revalidatePath("/", "layout");
  const t = await getTranslations("settings");
  return { ok: true, message: t("saved") };
}

export async function changePassword(_: ActionState, formData: FormData): Promise<ActionState> {
  const password = String(formData.get("password") ?? "");
  if (password.length < 8) return { ok: false, error: "ERR_PASSWORD" };
  const { supabase } = await user();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { ok: false, error: "ERR_UNKNOWN" };
  const t = await getTranslations("settings");
  return { ok: true, message: t("passwordChanged") };
}

export async function saveNotificationPrefs(_: ActionState, formData: FormData): Promise<ActionState> {
  const on = (k: string) => formData.get(k) === "on";
  const minutes = Number(formData.get("reminder_minutes"));
  if (![0, 15, 30, 60].includes(minutes)) return { ok: false, error: "ERR_UNKNOWN" };
  const { supabase, user: u } = await user();
  const { error } = await supabase.from("notification_preferences").upsert({
    user_id: u.id, push_enabled: on("push_enabled"), email_enabled: on("email_enabled"),
    notices: on("notices"), meetings: on("meetings"), laundry: on("laundry"), chat: on("chat"),
    reminder_minutes: minutes, quiet_hours: on("quiet_hours"),
  });
  if (error) return { ok: false, error: errorKey(error.message) };
  revalidatePath("/settings/notifications");
  const t = await getTranslations("settings");
  return { ok: true, message: t("saved") };
}

export async function savePushSubscription(sub: { endpoint: string; keys: { p256dh: string; auth: string } }, userAgent: string) {
  const { supabase, user: u } = await user();
  const { error } = await supabase.from("push_subscriptions").upsert(
    { user_id: u.id, endpoint: sub.endpoint, p256dh: sub.keys.p256dh, auth: sub.keys.auth, user_agent: userAgent.slice(0, 200) },
    { onConflict: "endpoint" });
  revalidatePath("/settings/notifications");
  return { ok: !error };
}

export async function removePushSubscription(endpoint: string) {
  const { supabase } = await user();
  await supabase.from("push_subscriptions").delete().eq("endpoint", endpoint);
  revalidatePath("/settings/notifications");
}
