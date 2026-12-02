import { notFound } from "next/navigation";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { Card, Chip, PageHead } from "@/components/ui/Card";
import { SectionTabs } from "@/components/shell/SectionTabs";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { requireActive } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/time";
import type { ChatMessage, ChatRoom } from "@/lib/types";
import { sendMessage, setRoomStatus } from "../actions";
import { ChatLive } from "./ChatLive";

export const metadata = { title: "Conversation" };

export default async function RoomPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const profile = await requireActive();
  const t = await getTranslations("messages");
  const locale = await getLocale();
  const supabase = await createClient();
  const [{ data: room }, { data: msgs }] = await Promise.all([
    supabase.from("chat_rooms").select("*").eq("id", id).maybeSingle(),
    supabase.from("chat_messages").select("*").eq("room_id", id).order("created_at").limit(300),
  ]);
  if (!room) notFound();
  const r = room as ChatRoom;
  const messages = (msgs ?? []) as ChatMessage[];
  const isBoard = ["board", "treasurer", "admin"].includes(profile.role);
  const others = r.flat_ids.filter((f) => f !== profile.flat_id);
  const who = [...others.map((f) => t("flat", { flat: f })), ...(r.includes_board ? [t("board")] : [])].join(", ");

  return (
    <>
      <PageHead title={r.subject || t(`topics.${r.topic}`)} sub={`${t(`topics.${r.topic}`)} · ${who}`} />
      <SectionTabs />
      <Card
        icon="messages"
        title={who || t("board")}
        right={r.status === "resolved" ? <Chip kind="good">{t("resolved")}</Chip> : <Chip kind="free">{t("open")}</Chip>}
      >
        <ChatLive roomId={r.id} />
        <div className="chat" aria-live="polite">
          {messages.map((m) => {
            const mine = m.sender_id === profile.id;
            return (
              <div key={m.id} className={`bub${mine ? " me" : ""}`}>
                {m.hidden ? <i>{t("removed")}</i> : m.body}
                <small>
                  {m.sender_flat ? t("flat", { flat: m.sender_flat }) : t("board")} · {formatDateTime(m.created_at, locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                </small>
              </div>
            );
          })}
        </div>
        <ActionForm action={sendMessage} resetOnSuccess className="stack">
          <input type="hidden" name="room_id" value={r.id} />
          <label className="f">
            <span className="sr-only">{t("message")}</span>
            <textarea className="t" name="body" required maxLength={2000} placeholder={t("writeReply")} rows={2} />
          </label>
          {isBoard && r.includes_board && (
            <label className="check"><input type="checkbox" name="as_board" /><span>{t("sendAsBoard")}</span></label>
          )}
          <div className="wrap-row">
            <SubmitButton className="btn">{t("send")}</SubmitButton>
          </div>
        </ActionForm>
        <div className="row">
          <Link className="link" href="/messages/conversations">← {t("allConversations")}</Link>
          <ActionForm action={setRoomStatus} className="inline-form">
            <input type="hidden" name="room_id" value={r.id} />
            <input type="hidden" name="status" value={r.status === "open" ? "resolved" : "open"} />
            <SubmitButton className="btn s sm">{r.status === "open" ? t("markResolved") : t("reopen")}</SubmitButton>
          </ActionForm>
        </div>
      </Card>
    </>
  );
}
