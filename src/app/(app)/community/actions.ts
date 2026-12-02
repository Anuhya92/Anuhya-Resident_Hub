"use server";
import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { errorKey } from "@/lib/errors";
import type { ActionState } from "@/components/ui/ActionForm";

export async function rsvp(_: ActionState, formData: FormData): Promise<ActionState> {
  const meeting = String(formData.get("meeting_id"));
  const answer = String(formData.get("answer"));
  if (!["yes", "no", "maybe"].includes(answer)) return { ok: false, error: "ERR_UNKNOWN" };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: me } = await supabase.from("profiles").select("flat_id").eq("id", user!.id).single();
  const { error } = await supabase.from("meeting_rsvps").upsert(
    { meeting_id: meeting, flat_id: me?.flat_id, answer, user_id: user!.id, updated_at: new Date().toISOString() },
    { onConflict: "meeting_id,flat_id" },
  );
  if (error) return { ok: false, error: errorKey(error.message) };
  revalidatePath("/", "layout");
  const t = await getTranslations("community");
  return { ok: true, message: t("rsvpSaved") };
}
