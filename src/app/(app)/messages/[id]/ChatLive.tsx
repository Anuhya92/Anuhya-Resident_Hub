"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

/** Refreshes the conversation when a new message arrives (Supabase Realtime). */
export function ChatLive({ roomId }: { roomId: string }) {
  const router = useRouter();
  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`room-${roomId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "chat_messages", filter: `room_id=eq.${roomId}` }, () => router.refresh())
      .subscribe();
    const el = document.querySelector(".chat");
    if (el) el.scrollTop = el.scrollHeight;
    return () => {
      supabase.removeChannel(channel);
    };
  }, [roomId, router]);
  useEffect(() => {
    const el = document.querySelector(".chat");
    if (el) el.scrollTop = el.scrollHeight;
  });
  return null;
}
