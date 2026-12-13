"use server";
import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { errorKey } from "@/lib/errors";
import type { ActionState } from "@/components/ui/ActionForm";

function refresh() {
  revalidatePath("/", "layout");
}

export async function bookSlot(_: ActionState, formData: FormData): Promise<ActionState> {
  const date = String(formData.get("date"));
  const slot = Number(formData.get("slot"));
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("book_slot", { p_date: date, p_slot: slot });
  if (error) return { ok: false, error: errorKey(error.message) };
  refresh();
  const t = await getTranslations("laundry");
  return { ok: true, message: t("booked", { code: (data as { code: string }).code }), at: Date.now() };
}

export async function cancelBooking(_: ActionState, formData: FormData): Promise<ActionState> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_booking", { p_booking: String(formData.get("id")) });
  if (error) return { ok: false, error: errorKey(error.message) };
  refresh();
  const t = await getTranslations("laundry");
  return { ok: true, message: t("cancelled") };
}

export async function rescheduleBooking(_: ActionState, formData: FormData): Promise<ActionState> {
  const booking = String(formData.get("booking_id") ?? "");
  const date = String(formData.get("date") ?? "");
  const slot = Number(formData.get("slot"));
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("reschedule_booking", {
    p_booking: booking,
    p_date: date,
    p_slot: slot,
  });
  if (error) return { ok: false, error: errorKey(error.message) };
  refresh();
  const t = await getTranslations("laundry");
  return { ok: true, message: t("rescheduled", { code: (data as { code: string }).code }) };
}

export async function checkIn(): Promise<ActionState> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("check_in");
  if (error) return { ok: false, error: errorKey(error.message) };
  refresh();
  const t = await getTranslations("laundry");
  return { ok: true, message: t("checkedIn", { code: (data as { code: string }).code }) };
}

export async function reportMachine(_: ActionState, formData: FormData): Promise<ActionState> {
  const machine = Number(formData.get("machine_id"));
  const description = String(formData.get("description") ?? "").trim();
  if (!machine) return { ok: false, error: "ERR_MACHINE" };
  if (description.length < 3) return { ok: false, error: "ERR_DESCRIPTION" };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: me } = await supabase.from("profiles").select("flat_id").eq("id", user!.id).single();
  const { error } = await supabase.from("machine_reports").insert({ machine_id: machine, description, user_id: user!.id, flat_id: me?.flat_id });
  if (error) return { ok: false, error: errorKey(error.message) };
  refresh();
  const t = await getTranslations("laundry");
  return { ok: true, message: t("reported") };
}
