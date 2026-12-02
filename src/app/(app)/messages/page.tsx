import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Card, PageHead } from "@/components/ui/Card";
import { SectionTabs } from "@/components/shell/SectionTabs";
import { requireActive } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { RoomList, type RoomWithLast } from "./RoomList";

export const metadata = { title: "Flat chat" };

export default async function FlatChatPage() {
  const profile = await requireActive();
  const t = await getTranslations("messages");
  const supabase = await createClient();
  const { data } = await supabase
    .from("chat_rooms").select("*, chat_messages(body, sender_flat, created_at, hidden)")
    .eq("status", "open").order("last_message_at", { ascending: false }).limit(30);
  return (
    <>
      <PageHead title={t("title")} sub={t("sub")} />
      <SectionTabs />
      <div className="row">
        <h2>{t("openRooms")}</h2>
        <Link className="btn" href="/messages/new">{t("newChat")}</Link>
      </div>
      <Card>
        <RoomList rooms={(data ?? []) as RoomWithLast[]} myFlat={profile.flat_id} />
      </Card>
      <p className="muted">{t("privacyNote")}</p>
    </>
  );
}
