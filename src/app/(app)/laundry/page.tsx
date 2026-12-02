import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { Card, Chip, PageHead } from "@/components/ui/Card";
import { SectionTabs } from "@/components/shell/SectionTabs";
import { requireActive } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getLaundryRules, getSlots, slotLabel } from "@/lib/data";
import { addDays, formatDay, todayStockholm } from "@/lib/time";
import type { Availability, Booking, Machine } from "@/lib/types";

export const metadata = { title: "Laundry" };

export default async function LaundryOverview() {
  await requireActive();
  const t = await getTranslations("laundry");
  const locale = await getLocale();
  const supabase = await createClient();
  const today = todayStockholm();
  const [slots, rules] = await Promise.all([getSlots(), getLaundryRules()]);
  const [{ data: avail }, { data: mine }, { data: machines }] = await Promise.all([
    supabase.rpc("slot_availability", { p_from: today, p_to: addDays(today, 6) }),
    supabase.from("bookings").select("*").eq("status", "active").gte("date", today).order("date").order("slot_id").limit(3),
    supabase.from("laundry_machines").select("*").order("sort"),
  ]);
  const a = (avail ?? []) as Availability[];
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i));
  return (
    <>
      <PageHead title={t("title")} sub={t("sub")} />
      <SectionTabs />
      {!rules.open && <div className="msg-err">{t("roomClosed")}</div>}
      <div className="grid">
        <Card icon="calendar" title={t("thisWeek")} className="span-2">
          <div className="scroll">
            <table className="tb">
              <thead>
                <tr>
                  <th scope="col">{t("day")}</th>
                  {slots.map((s) => <th key={s.id} scope="col">{slotLabel(s)}</th>)}
                </tr>
              </thead>
              <tbody>
                {days.map((d) => (
                  <tr key={d}>
                    <th scope="row" style={{ textAlign: "left", fontWeight: 600 }}>
                      <Link href={`/laundry/book?day=${d}`} className="link">{formatDay(d, locale)}</Link>
                    </th>
                    {slots.map((s) => {
                      const st = a.find((x) => x.day === d && x.slot_id === s.id)?.state ?? "free";
                      return <td key={s.id}><Chip kind={st}>{t(`state.${st}`)}</Chip></td>;
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Link className="btn" href="/laundry/book">{t("bookSlot")}</Link>
        </Card>
        <Card icon="laundry" title={t("myNext")}>
          {(mine ?? []).length === 0 && <div className="muted">{t("noUpcoming")}</div>}
          {((mine ?? []) as Booking[]).map((b) => (
            <div className="slot" key={b.id}>
              <span>{formatDay(b.date, locale)} · {slotLabel(slots.find((s) => s.id === b.slot_id)!)}</span>
              <Chip kind="yours">{t("state.yours")}</Chip>
            </div>
          ))}
          <Link className="link mt" href="/laundry/bookings">{t("allBookings")} →</Link>
        </Card>
        <Card icon="wrench" title={t("machines")}>
          {((machines ?? []) as Machine[]).map((m) => (
            <div className="slot" key={m.id}>
              {m.name}
              <Chip kind={m.status === "ok" ? "good" : "bad"}>{t(`machine.${m.status}`)}</Chip>
            </div>
          ))}
          <Link className="link mt" href="/laundry/report">{t("reportMachine")} →</Link>
        </Card>
        <Card icon="information" title={t("rulesTitle")}>
          <ul className="muted" style={{ margin: 0, paddingLeft: 18 }}>
            <li>{t("ruleDay")}</li>
            <li>{t("ruleWeek", { n: rules.per_week })}</li>
            <li>{t("ruleAhead", { n: rules.days_ahead })}</li>
            <li>{t("ruleCancel", { n: rules.cancel_hours })}</li>
            <li>{t("ruleCheckIn", { n: rules.grace_minutes })}</li>
          </ul>
          <Link className="link mt" href="/information">{t("allRules")} →</Link>
        </Card>
      </div>
    </>
  );
}
