import { getTranslations } from "next-intl/server";
import { Card, PageHead } from "@/components/ui/Card";
import { SectionTabs } from "@/components/shell/SectionTabs";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { requireActive } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { saveNotificationPrefs } from "@/app/(app)/settings/actions";
import { PushToggle } from "@/app/(app)/settings/notifications/PushToggle";

export async function SettingsNotifications({ embed = false }: { embed?: boolean }) {
  const p = await requireActive();
  const t = await getTranslations("settings");
  const supabase = await createClient();
  const [{ data }, { count }] = await Promise.all([
    supabase.from("notification_preferences").select("*").eq("user_id", p.id).maybeSingle(),
    supabase.from("push_subscriptions").select("id", { count: "exact", head: true }).eq("user_id", p.id),
  ]);
  const n = data ?? { push_enabled: true, email_enabled: true, notices: true, meetings: true, laundry: true, chat: true, chat_public: true, reminder_minutes: 30, quiet_hours: true };
  const box = (name: string, label: string, v: boolean) => (
    <label className="check"><input type="checkbox" name={name} defaultChecked={v} /><span>{label}</span></label>
  );
  return (
    <>
      {!embed && <PageHead title={t("notificationsTitle")} sub={t("notificationsSub")} />}
      {!embed && <SectionTabs />}
      <div className="grid2">
        <Card icon="phone" title={t("pushTitle")}>
          <p className="muted" style={{ margin: 0 }}>{t("pushBody")}</p>
          <PushToggle vapidKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? ""} hasSubscription={(count ?? 0) > 0} />
        </Card>
        <Card icon="bell" title={t("chooseTitle")}>
          <ActionForm action={saveNotificationPrefs}>
            {box("push_enabled", t("channelPush"), n.push_enabled)}
            {box("email_enabled", t("channelEmail"), n.email_enabled)}
            <hr style={{ border: 0, borderTop: "1px solid var(--line)", width: "100%" }} />
            {box("notices", t("catNotices"), n.notices)}
            {box("meetings", t("catMeetings"), n.meetings)}
            {box("laundry", t("catLaundry"), n.laundry)}
            {box("chat", t("catChat"), n.chat)}
            {box("chat_public", t("catChatPublic"), n.chat_public)}
            <label className="f">
              {t("reminder")}
              <select className="t" name="reminder_minutes" defaultValue={n.reminder_minutes}>
                {[0, 15, 30, 60].map((m) => <option key={m} value={m}>{m === 0 ? t("noReminder") : t("minutesBefore", { n: m })}</option>)}
              </select>
            </label>
            {box("quiet_hours", t("quietHours"), n.quiet_hours)}
            <SubmitButton className="btn">{t("save")}</SubmitButton>
          </ActionForm>
        </Card>
      </div>
    </>
  );
}
