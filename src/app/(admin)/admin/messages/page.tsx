import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { Card, Empty, PageHead } from "@/components/ui/Card";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/time";
import type { ChatMessage, ChatRoom } from "@/lib/types";
import { pinMessage } from "@/app/(app)/messages/actions";
import { hideMessage } from "../actions";

export const metadata = { title: "Messages (admin)" };

type Row = ChatMessage & { chat_rooms: Pick<ChatRoom, "channel" | "is_public"> };

export default async function MessagesAdmin() {
  await requireAdmin("messages");
  const t = await getTranslations("admin");
  const tm = await getTranslations("messages");
  const locale = await getLocale();
  const db = await createClient();
  const [{ data: pinned }, { data: recent }, { data: reported }] = await Promise.all([
    db.from("chat_messages").select("*, chat_rooms!inner(channel, is_public)").eq("pinned", true).eq("chat_rooms.is_public", true).order("pinned_at", { ascending: false }),
    db.from("chat_messages").select("*, chat_rooms!inner(channel, is_public)").eq("chat_rooms.is_public", true).order("created_at", { ascending: false }).limit(15),
    db.from("chat_rooms").select("*, chat_messages(*)").eq("is_public", false).eq("reported", true).order("last_message_at", { ascending: false }).limit(20),
  ]);
  const pins = (pinned ?? []) as Row[];
  const latest = (recent ?? []) as Row[];
  const rooms = (reported ?? []) as (ChatRoom & { chat_messages: ChatMessage[] })[];

  const hideForm = (m: ChatMessage) => (
    <ActionForm action={hideMessage} className="inline-form">
      <input type="hidden" name="id" value={m.id} /><input type="hidden" name="hide" value={m.hidden ? "0" : "1"} />
      <SubmitButton className="btn s sm">{m.hidden ? t("show") : t("hide")}</SubmitButton>
    </ActionForm>
  );

  return (
    <>
      <PageHead title={t("messagesTitle")} sub={t("messagesSub")} />
      <Card title={t("pinnedInChannels")} right={<Link className="link" href="/messages">{t("openChatRoom")} →</Link>}>
        <div className="list">
          {pins.length === 0 && <div className="li muted">{tm("nothingPinned")}</div>}
          {pins.map((m) => (
            <div className="li" key={m.id}>
              <div className="grow">
                <b># {m.chat_rooms.channel} · {m.sender_flat ? tm("flat", { flat: m.sender_flat }) : tm("board")}</b>
                <div className="muted">{m.body}</div>
              </div>
              <ActionForm action={pinMessage} className="inline-form">
                <input type="hidden" name="id" value={m.id} /><input type="hidden" name="pin" value="0" />
                <SubmitButton className="btn s sm">{tm("unpin")}</SubmitButton>
              </ActionForm>
            </div>
          ))}
        </div>
      </Card>
      <Card title={t("reportedTitle")}>
        {rooms.length === 0 ? <Empty>{t("noReported")}</Empty> : (
          <div className="stack">
            {rooms.map((r) => (
              <div key={r.id}>
                <b>{r.flat_ids.map((f) => tm("flat", { flat: f })).join(", ")} · {tm(`topics.${r.topic}`)}</b>
                <div className="list">
                  {[...r.chat_messages].sort((a, b) => a.created_at.localeCompare(b.created_at)).slice(-8).map((m) => (
                    <div className="li" key={m.id}>
                      <span className="flat">{m.sender_flat ?? "B"}</span>
                      <div className="grow"><div style={m.hidden ? { opacity: 0.5 } : undefined}>{m.body}</div><div className="muted">{formatDateTime(m.created_at, locale)}</div></div>
                      {hideForm(m)}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
      <Card title={t("recentInChannels")}>
        <div className="list">
          {latest.length === 0 && <div className="li muted">{t("none")}</div>}
          {latest.map((m) => (
            <div className="li" key={m.id}>
              <span className="flat">{m.sender_flat ?? "B"}</span>
              <div className="grow">
                <div style={m.hidden ? { opacity: 0.5 } : undefined}>{m.body}</div>
                <div className="muted"># {m.chat_rooms.channel} · {formatDateTime(m.created_at, locale)}</div>
              </div>
              {hideForm(m)}
            </div>
          ))}
        </div>
      </Card>
    </>
  );
}
