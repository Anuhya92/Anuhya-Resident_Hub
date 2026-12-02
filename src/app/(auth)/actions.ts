"use server";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { getLocale, getTranslations } from "next-intl/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { ActionState } from "@/components/ui/ActionForm";
import { env } from "@/lib/env";

const FLATS = Array.from({ length: 7 }, (_, f) => [1, 2, 3, 4].map((n) => (f + 1) * 100 + n)).flat();

export async function signIn(_: ActionState, formData: FormData): Promise<ActionState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const next = String(formData.get("next") ?? "/");
  if (!email || !password) return { ok: false, error: "ERR_REQUIRED" };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    if (/confirm/i.test(error.message)) return { ok: false, error: "ERR_EMAIL_NOT_CONFIRMED" };
    if (/rate|too many/i.test(error.message)) return { ok: false, error: "ERR_RATE_LIMIT" };
    return { ok: false, error: "ERR_LOGIN" };
  }
  redirect(next.startsWith("/") && !next.startsWith("//") ? next : "/");
}

async function verifyTurnstile(token: string | null): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return true; // not configured
  if (!token) return false;
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0] ?? "";
  const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    body: new URLSearchParams({ secret, response: token, remoteip: ip }),
  });
  const data = (await res.json()) as { success: boolean };
  return data.success;
}

const signUpSchema = z.object({
  full_name: z.string().trim().min(2).max(80),
  email: z.string().trim().email(),
  password: z.string().min(8).max(72),
  flat_id: z.coerce.number().refine((n) => FLATS.includes(n)),
  privacy: z.literal("on"),
});

export async function signUp(_: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = signUpSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    const field = parsed.error.issues[0]?.path[0];
    const map: Record<string, string> = { full_name: "ERR_NAME", email: "ERR_EMAIL", password: "ERR_PASSWORD", flat_id: "ERR_FLAT", privacy: "ERR_PRIVACY" };
    return { ok: false, error: map[String(field)] ?? "ERR_REQUIRED" };
  }
  if (!(await verifyTurnstile(formData.get("cf-turnstile-response") as string | null))) return { ok: false, error: "ERR_BOT" };
  const locale = await getLocale();
  const supabase = await createClient();
  const { full_name, email, password, flat_id } = parsed.data;
  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { full_name, flat_id: String(flat_id), language: locale },
      emailRedirectTo: `${env.appUrl()}/auth/callback?next=/pending`,
    },
  });
  if (error) {
    if (/registered|exists/i.test(error.message)) return { ok: false, error: "ERR_EMAIL_TAKEN" };
    if (/rate|too many/i.test(error.message)) return { ok: false, error: "ERR_RATE_LIMIT" };
    return { ok: false, error: "ERR_UNKNOWN" };
  }
  const t = await getTranslations("auth");
  return { ok: true, message: t("checkEmail", { email }) };
}

export async function resetPassword(_: ActionState, formData: FormData): Promise<ActionState> {
  const email = String(formData.get("email") ?? "").trim();
  if (!email) return { ok: false, error: "ERR_EMAIL" };
  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${env.appUrl()}/auth/callback?next=/settings/account` });
  const t = await getTranslations("auth");
  return { ok: true, message: t("resetSent") };
}
