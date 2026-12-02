import { getLocale, getTranslations } from "next-intl/server";
import { Card, Chip, Empty, PageHead } from "@/components/ui/Card";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/time";
import { retryDelivery } from "../actions";

export const metadata = { title: "Notifications (admin)" };

type Row = { id: string; channel: string; status: string; attempts: number; error: string | null; created_at: string };

export default async function NotificationsAdmin() {
  await requireAdmin("notifications");
  const t = await getTranslations("admin");
  const locale = await getLocale();
  const db = await createClient();
  const { data } = await db.from("notification_deliveries").select("*").order("created_at", { ascending: false }).limit(50);
  const rows = (data ?? []) as Row[];
  const counts = (s: string) => rows.filter((r) => r.status === s).length;
  return (
    <>
      <PageHead title={t("notificationsTitle")} sub={t("notificationsSub")} />
      <div className="grid">
        {(["queued", "sent", "failed", "skipped"] as const).map((s) => (
          <div className="card" key={s}><div className="stat">{counts(s)}</div><div className="muted">{t(`delivery.${s}`)}</div></div>
        ))}
      </div>
      <Card icon="bell" title={t("recentDeliveries")}>
        {rows.length === 0 ? <Empty>{t("none")}</Empty> : (
          <div className="scroll"><table className="tb">
            <thead><tr><th>{t("when")}</th><th>{t("channel")}</th><th>{t("status.label")}</th><th>{t("attempts")}</th><th>{t("error")}</th><th></th></tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.id}><td>{formatDateTime(r.created_at, locale)}</td><td>{r.channel}</td>
                <td><Chip kind={r.status === "sent" ? "good" : r.status === "failed" ? "bad" : "taken"}>{t(`delivery.${r.status}`)}</Chip></td>
                <td>{r.attempts}</td><td className="muted">{r.error ?? ""}</td>
                <td>{(r.status === "failed" || r.status === "skipped") && <ActionForm action={retryDelivery} className="inline-form"><input type="hidden" name="id" value={r.id} /><SubmitButton className="btn s sm">{t("retry")}</SubmitButton></ActionForm>}</td></tr>
            ))}</tbody>
          </table></div>
        )}
      </Card>
    </>
  );
}
