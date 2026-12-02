import { getLocale, getTranslations } from "next-intl/server";
import { Card, Empty, PageHead } from "@/components/ui/Card";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/time";
import type { ChatMessage, ChatRoom } from "@/lib/types";
import { hideMessage } from "../actions";

export const metadata = { title: "Messages (admin)" };

export default async function MessagesAdmin() {
  await requireAdmin("messages");
  const t = await getTranslations("admin");
  const tm = await getTranslations("messages");
  const locale = await getLocale();
  const db = await createClient();
  const { data } = await db.from("chat_rooms").select("*, chat_messages(*)").order("last_message_at", { ascending: false }).limit(20);
  const rooms = (data ?? []) as (ChatRoom & { chat_messages: ChatMessage[] })[];
  return (
    <>
      <PageHead title={t("messagesTitle")} sub={t("messagesSub")} />
      {rooms.length === 0 ? <Empty>{t("none")}</Empty> : (
        <div className="stack">
          {rooms.map((r) => (
            <Card key={r.id} icon="messages" title={`${r.subject || tm(`topics.${r.topic}`)} · ${r.flat_ids.join(", ")}`} right={formatDateTime(r.last_message_at, locale)}>
              <div className="list">
                {[...r.chat_messages].sort((a, b) => a.created_at.localeCompare(b.created_at)).slice(-8).map((m) => (
                  <div className="li" key={m.id}>
                    <span className="flat">{m.sender_flat ?? "B"}</span>
                    <div className="grow"><div style={m.hidden ? { opacity: 0.5 } : undefined}>{m.body}</div><div className="muted">{formatDateTime(m.created_at, locale)}</div></div>
                    <ActionForm action={hideMessage} className="inline-form">
                      <input type="hidden" name="id" value={m.id} /><input type="hidden" name="hide" value={m.hidden ? "0" : "1"} />
                      <SubmitButton className="btn s sm">{m.hidden ? t("show") : t("hide")}</SubmitButton>
                    </ActionForm>
                  </div>
                ))}
              </div>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
