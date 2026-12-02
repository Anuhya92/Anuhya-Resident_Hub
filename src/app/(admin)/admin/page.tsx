import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Card, PageHead } from "@/components/ui/Card";
import { getAdminSections, requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { todayStockholm } from "@/lib/time";

export const metadata = { title: "Admin" };

export default async function AdminDashboard() {
  await requireAdmin("dashboard");
  const t = await getTranslations("admin");
  const sections = await getAdminSections();
  const db = await createClient();
  const today = todayStockholm();
  const count = async (q: PromiseLike<{ count: number | null }>) => (await q).count ?? 0;
  const [pending, bookings, reports, failed] = await Promise.all([
    sections.includes("residents") ? count(db.from("profiles").select("id", { count: "exact", head: true }).eq("status", "pending")) : 0,
    sections.includes("laundry") ? count(db.from("bookings").select("id", { count: "exact", head: true }).eq("date", today).eq("status", "active")) : 0,
    sections.includes("machines") ? count(db.from("machine_reports").select("id", { count: "exact", head: true }).neq("status", "resolved")) : 0,
    sections.includes("notifications") ? count(db.from("notification_deliveries").select("id", { count: "exact", head: true }).eq("status", "failed")) : 0,
  ]);
  const tiles = [
    { s: "residents", href: "/admin/residents", n: pending, label: t("pendingResidents") },
    { s: "laundry", href: "/admin/laundry", n: bookings, label: t("bookingsToday") },
    { s: "machines", href: "/admin/machines", n: reports, label: t("openReports") },
    { s: "notifications", href: "/admin/notifications", n: failed, label: t("failedDeliveries") },
  ].filter((x) => sections.includes(x.s as never));
  return (
    <>
      <PageHead title={t("dashboardTitle")} sub={t("dashboardSub")} />
      <div className="grid">
        {tiles.map((x) => (
          <Link key={x.s} href={x.href} className="card" style={{ textDecoration: "none", color: "inherit" }}>
            <div className="stat">{x.n}</div>
            <div className="muted">{x.label}</div>
          </Link>
        ))}
      </div>
      <Card icon="information" title={t("yourAccess")}>
        <div className="wrap-row">{sections.map((s) => <span key={s} className="chip taken">{t(`nav.${s}`)}</span>)}</div>
      </Card>
    </>
  );
}
