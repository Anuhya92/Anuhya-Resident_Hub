"use client";
import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

/**
 * Keeps the open room up to date (Supabase Realtime) and keeps the feed scrolled to the newest
 * message, unless the reader has scrolled up to read older messages. Opening a room starts at the bottom.
 */
export function RoomLive({ roomId, feedId }: { roomId: string; feedId: string }) {
  const router = useRouter();
  const nearBottom = useRef(true);

  useEffect(() => {
    const feed = document.getElementById(feedId);
    if (!feed) return;
    if (!location.hash) feed.scrollTop = feed.scrollHeight;
    nearBottom.current = true;
    const onScroll = () => {
      nearBottom.current = feed.scrollHeight - feed.scrollTop - feed.clientHeight < 80;
    };
    feed.addEventListener("scroll", onScroll, { passive: true });
    const supabase = createClient();
    const channel = supabase
      .channel(`room-${roomId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "chat_messages", filter: `room_id=eq.${roomId}` }, () => router.refresh())
      .subscribe();
    return () => {
      feed.removeEventListener("scroll", onScroll);
      supabase.removeChannel(channel);
    };
  }, [roomId, feedId, router]);

  useEffect(() => {
    const feed = document.getElementById(feedId);
    if (feed && nearBottom.current) feed.scrollTop = feed.scrollHeight;
  });
  return null;
}
