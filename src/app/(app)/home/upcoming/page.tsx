import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { Card, Empty, PageHead } from "@/components/ui/Card";
import { SectionTabs } from "@/components/shell/SectionTabs";
import { requireActive } from "@/lib/auth";
import { pick } from "@/lib/content";
import { createClient } from "@/lib/supabase/server";
import { getSlots, slotLabel } from "@/lib/data";
import { formatDateTime, formatDay, todayStockholm } from "@/lib/time";
import type { Booking, Meeting } from "@/lib/types";

export const metadata = { title: "Upcoming activities" };

type Item = { when: string; sort: string; title: string; sub: string; href: string; icon: string };

export default async function UpcomingPage() {
  await requireActive();
  const t = await getTranslations("home");
  const locale = await getLocale();
  const supabase = await createClient();
  const slots = await getSlots();
  const today = todayStockholm();
  const [{ data: b }, { data: m }, { data: blocks }] = await Promise.all([
    supabase.from("bookings").select("*").eq("status", "active").gte("date", today).order("date"),
    supabase.from("meetings").select("*").gte("starts_at", new Date().toISOString()).order("starts_at").limit(10),
    supabase.from("maintenance_blocks").select("*").gte("date", today).order("date").limit(10),
  ]);
  const items: Item[] = [];
  for (const x of (b ?? []) as Booking[]) {
    const s = slots.find((y) => y.id === x.slot_id)!;
    items.push({ when: `${formatDay(x.date, locale)} · ${slotLabel(s)}`, sort: `${x.date}T${s.start_time}`, title: t("laundryTime"), sub: x.code, href: "/laundry/bookings", icon: "laundry" });
  }
  for (const x of (m ?? []) as Meeting[]) {
    items.push({ when: formatDateTime(x.starts_at, locale, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }), sort: new Date(x.starts_at).toISOString(), title: pick(locale, x.title, x.title_sv), sub: x.location, href: "/community/meetings", icon: "community" });
  }
  for (const x of (blocks ?? []) as { date: string; slot_id: number | null; reason: string }[]) {
    const s = x.slot_id ? slots.find((y) => y.id === x.slot_id) : null;
    items.push({ when: `${formatDay(x.date, locale)}${s ? " · " + slotLabel(s) : ""}`, sort: `${x.date}T${s?.start_time ?? "00:00"}`, title: t("laundryClosed"), sub: x.reason, href: "/laundry/book", icon: "warning" });
  }
  items.sort((a, b) => a.sort.localeCompare(b.sort));
  return (
    <>
      <PageHead title={t("upcomingTitle")} sub={t("upcomingSub")} />
      <SectionTabs />
      <Card>
        {items.length === 0 ? <Empty>{t("nothingUpcoming")}</Empty> : (
          <div className="list">
            {items.map((i, k) => (
              <Link key={k} href={i.href} className="li" style={{ textDecoration: "none", color: "inherit" }}>
                <span className="flat"><span className="sr-only">{i.icon}</span>{k + 1}</span>
                <div className="grow">
                  <b>{i.title}</b>
                  <div className="muted">{i.when} · {i.sub}</div>
                </div>
                <span aria-hidden>›</span>
              </Link>
            ))}
          </div>
        )}
      </Card>
    </>
  );
}
