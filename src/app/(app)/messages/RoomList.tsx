import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { Chip, Empty } from "@/components/ui/Card";
import { formatDateTime } from "@/lib/time";
import type { ChatMessage, ChatRoom } from "@/lib/types";

export type RoomWithLast = ChatRoom & { chat_messages: Pick<ChatMessage, "body" | "sender_flat" | "created_at" | "hidden">[] };

/** List of conversations with the latest message. Flats are shown by number only. */
export async function RoomList({ rooms, myFlat }: { rooms: RoomWithLast[]; myFlat: number | null }) {
  const t = await getTranslations("messages");
  const locale = await getLocale();
  if (rooms.length === 0) return <Empty>{t("noRooms")}</Empty>;
  return (
    <div className="list">
      {rooms.map((r) => {
        const last = [...(r.chat_messages ?? [])].sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
        const others = r.flat_ids.filter((f) => f !== myFlat);
        const who = [...others.map((f) => t("flat", { flat: f })), ...(r.includes_board ? [t("board")] : [])].join(", ");
        return (
          <Link key={r.id} href={`/messages/${r.id}`} className="li" style={{ textDecoration: "none", color: "inherit" }}>
            <span className="flat">{others[0] ?? "B"}</span>
            <div className="grow" style={{ minWidth: 0 }}>
              <b>{r.subject || t(`topics.${r.topic}`)}</b>
              <div className="muted">{who} · {t(`topics.${r.topic}`)}</div>
              {last && (
                <div className="muted" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {last.sender_flat ? t("flat", { flat: last.sender_flat }) : t("board")}: {last.hidden ? t("removed") : last.body}
                </div>
              )}
            </div>
            <div style={{ textAlign: "right", flex: "none" }}>
              <div className="muted">{formatDateTime(r.last_message_at, locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</div>
              {r.status === "resolved" && <Chip kind="good">{t("resolved")}</Chip>}
            </div>
          </Link>
        );
      })}
    </div>
  );
}
