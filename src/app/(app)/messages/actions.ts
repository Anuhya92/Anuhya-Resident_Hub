"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { errorKey } from "@/lib/errors";
import type { ActionState } from "@/components/ui/ActionForm";

import { TOPICS } from "@/lib/chat";
const VALID_FLATS = new Set(Array.from({ length: 7 }, (_, f) => [1, 2, 3, 4].map((n) => (f + 1) * 100 + n)).flat());

async function me() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data } = await supabase.from("profiles").select("id, flat_id, role, status").eq("id", user!.id).single();
  return { supabase, profile: data as { id: string; flat_id: number | null; role: string; status: string } };
}

/** Starts a conversation with one or more flats (and optionally the board). Only flat numbers are shown. */
export async function startChat(_: ActionState, formData: FormData): Promise<ActionState> {
  const topic = String(formData.get("topic"));
  const subject = String(formData.get("subject") ?? "").trim().slice(0, 120);
  const body = String(formData.get("body") ?? "").trim();
  const includesBoard = formData.get("board") === "on";
  const targets = String(formData.get("flats") ?? "")
    .split(/[\s,;]+/).map(Number).filter((n) => VALID_FLATS.has(n));
  if (!TOPICS.includes(topic as (typeof TOPICS)[number])) return { ok: false, error: "ERR_TOPIC" };
  if (body.length < 1) return { ok: false, error: "ERR_MESSAGE" };
  const { supabase, profile } = await me();
  if (!profile.flat_id) return { ok: false, error: "ERR_NOT_ACTIVE" };
  const flats = Array.from(new Set([profile.flat_id, ...targets]));
  if (flats.length < 2 && !includesBoard) return { ok: false, error: "ERR_CHAT_TARGET" };

  const { data: room, error } = await supabase
    .from("chat_rooms")
    .insert({ topic, subject, flat_ids: flats, includes_board: includesBoard, created_by: profile.id })
    .select("id").single();
  if (error || !room) return { ok: false, error: errorKey(error?.message) };
  const { error: e2 } = await supabase.from("chat_messages").insert({ room_id: room.id, sender_id: profile.id, sender_flat: profile.flat_id, body });
  if (e2) return { ok: false, error: errorKey(e2.message) };
  revalidatePath("/messages");
  redirect(`/messages/${room.id}`);
}

export async function sendMessage(_: ActionState, formData: FormData): Promise<ActionState> {
  const roomId = String(formData.get("room_id"));
  const body = String(formData.get("body") ?? "").trim();
  const asBoard = formData.get("as_board") === "on";
  if (!body) return { ok: false, error: "ERR_MESSAGE" };
  if (body.length > 2000) return { ok: false, error: "ERR_TOO_LONG" };
  const { supabase, profile } = await me();
  const { error } = await supabase.from("chat_messages").insert({
    room_id: roomId, sender_id: profile.id, sender_flat: asBoard ? null : profile.flat_id, body,
  });
  if (error) return { ok: false, error: errorKey(error.message) };
  revalidatePath(`/messages/${roomId}`);
  return { ok: true, at: Date.now() };
}

export async function setRoomStatus(_: ActionState, formData: FormData): Promise<ActionState> {
  const roomId = String(formData.get("room_id"));
  const status = formData.get("status") === "resolved" ? "resolved" : "open";
  const supabase = await createClient();
  const { error } = await supabase.from("chat_rooms").update({ status }).eq("id", roomId);
  if (error) return { ok: false, error: errorKey(error.message) };
  revalidatePath("/messages", "layout");
  return { ok: true };
}
