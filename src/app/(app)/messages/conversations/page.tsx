import { getTranslations } from "next-intl/server";
import { Card, PageHead } from "@/components/ui/Card";
import { SectionTabs } from "@/components/shell/SectionTabs";
import { requireActive } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { RoomList, type RoomWithLast } from "../RoomList";

export const metadata = { title: "My conversations" };

export default async function ConversationsPage() {
  const profile = await requireActive();
  const t = await getTranslations("messages");
  const supabase = await createClient();
  // Only rooms the flat takes part in (admins see moderated rooms in the admin area instead).
  let q = supabase.from("chat_rooms").select("*, chat_messages(body, sender_flat, created_at, hidden)").order("last_message_at", { ascending: false }).limit(100);
  if (profile.flat_id) q = q.contains("flat_ids", [profile.flat_id]);
  const { data } = await q;
  return (
    <>
      <PageHead title={t("conversationsTitle")} sub={t("conversationsSub")} />
      <SectionTabs />
      <Card>
        <RoomList rooms={(data ?? []) as RoomWithLast[]} myFlat={profile.flat_id} />
      </Card>
    </>
  );
}
