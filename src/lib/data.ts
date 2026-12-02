import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { TimeSlot } from "@/lib/types";

export interface LaundryRules { open: boolean; days_ahead: number; per_week: number; cancel_hours: number; grace_minutes: number }
export interface FeeSettings { due_day: string; bankgiro: string; recipient: string; autogiro: boolean; treasurer_email: string }
export interface BuildingSettings { name: string; address: string; org_number: string; built: number; floors: number; flats: number }

const DEFAULT_RULES: LaundryRules = { open: true, days_ahead: 30, per_week: 3, cancel_hours: 2, grace_minutes: 20 };

export const getSlots = cache(async (): Promise<TimeSlot[]> => {
  const supabase = await createClient();
  const { data } = await supabase.from("time_slots").select("*").order("id");
  return (data ?? []) as TimeSlot[];
});

export const getSetting = cache(async <T,>(key: string): Promise<T | null> => {
  const supabase = await createClient();
  const { data } = await supabase.from("app_settings").select("value").eq("key", key).maybeSingle();
  return (data?.value as T) ?? null;
});

export async function getLaundryRules(): Promise<LaundryRules> {
  return { ...DEFAULT_RULES, ...((await getSetting<Partial<LaundryRules>>("laundry")) ?? {}) };
}

export function slotLabel(slot: TimeSlot) {
  return `${slot.start_time.slice(0, 5)}–${slot.end_time.slice(0, 5)}`;
}
