import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { Chip, PageHead } from "@/components/ui/Card";
import { SectionTabs } from "@/components/shell/SectionTabs";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { requireActive } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getLaundryRules, getSlots, slotLabel } from "@/lib/data";
import { addDays, countInWeek, formatDay, todayStockholm, weekStart } from "@/lib/time";
import type { Availability, Booking } from "@/lib/types";
import { bookSlot, rescheduleBooking } from "../actions";

export const metadata = { title: "Book a slot" };

export default async function BookPage({ searchParams }: { searchParams: Promise<{ day?: string; change?: string }> }) {
  await requireActive();
  const t = await getTranslations("laundry");
  const locale = await getLocale();
  const supabase = await createClient();
  const today = todayStockholm();
  const [slots, rules] = await Promise.all([getSlots(), getLaundryRules()]);
  const last = addDays(today, rules.days_ahead);
  const { day: dayParam, change: changeId } = await searchParams;
  const day = dayParam && /^\d{4}-\d{2}-\d{2}$/.test(dayParam) && dayParam >= today && dayParam <= last ? dayParam : today;

  const { data: changeRow } = changeId
    ? await supabase.from("bookings").select("*").eq("id", changeId).eq("status", "active").is("checked_in_at", null).maybeSingle()
    : { data: null };
  const changeBooking = (changeRow ?? null) as Booking | null;

  const ws = weekStart(day);
  const [{ data: avail }, { data: mine }] = await Promise.all([
    supabase.rpc("slot_availability", { p_from: today, p_to: last }),
    supabase.from("bookings").select("id, date, status").in("status", ["active", "completed", "no_show"]).gte("date", ws).lt("date", addDays(ws, 7)),
  ]);
  const a = (avail ?? []) as Availability[];
  const myBookings = (mine ?? []) as Pick<Booking, "id" | "date" | "status">[];
  const usedThisWeek = countInWeek(myBookings.map((b) => b.date), day) - (changeBooking && changeBooking.date >= ws && changeBooking.date < addDays(ws, 7) ? 1 : 0);
  const days = Array.from({ length: rules.days_ahead + 1 }, (_, i) => addDays(today, i));
  const hasToday = a.some((x) => x.day === day && x.state === "yours" && x.booking_id !== changeBooking?.id);

  return (
    <>
      <PageHead title={changeBooking ? t("modifyTitle") : t("bookTitle")} sub={changeBooking ? t("modifySub") : t("bookSub")} />
      <SectionTabs />
      <nav className="days" aria-label={t("chooseDay")}>
        {days.map((d) => {
          const free = a.filter((x) => x.day === d && x.state === "free").length;
          const [, , dd] = d.split("-");
          return (
            <Link key={d} href={`/laundry/book?${changeBooking ? `change=${changeBooking.id}&` : ""}day=${d}`} className={`day${d === day ? " on" : ""}`} aria-current={d === day ? "date" : undefined} scroll={false}
              aria-label={`${formatDay(d, locale, { weekday: "long", day: "numeric", month: "long" })}, ${t("freeCount", { n: free })}`}>
              <span>{formatDay(d, locale, { weekday: "short" })}</span>
              <b>{Number(dd)}</b>
              <span>{free > 0 ? t("freeShort", { n: free }) : "–"}</span>
            </Link>
          );
        })}
      </nav>
      <div className="row">
        <h2>{formatDay(day, locale, { weekday: "long", day: "numeric", month: "long" })}</h2>
        <span className="muted">{t("weekUsage", { used: usedThisWeek, max: rules.per_week })}</span>
      </div>
      <div className="slots3">
        {slots.map((s) => {
          const x = a.find((y) => y.day === day && y.slot_id === s.id);
          const st = x?.state ?? "free";
          const canBook = st === "free" && !hasToday && usedThisWeek < rules.per_week && rules.open;
          return (
            <div key={s.id} className="sl" aria-disabled={!canBook}>
              <div className="row">
                <b>{slotLabel(s)}</b>
                <Chip kind={st}>{t(`state.${st}`)}</Chip>
              </div>
              <span className="muted">{locale === "sv" ? s.name_sv : s.name_en}</span>
              {st === "free" && (
                <ActionForm action={changeBooking ? rescheduleBooking : bookSlot} className="stack">
                  {changeBooking && <input type="hidden" name="booking_id" value={changeBooking.id} />}
                  <input type="hidden" name="date" value={day} />
                  <input type="hidden" name="slot" value={s.id} />
                  <SubmitButton className="btn full" pendingText={t("booking")}>{changeBooking ? t("changeToThis") : t("bookThis")}</SubmitButton>
                  {!canBook && <span className="muted">{hasToday ? t("ruleDay") : usedThisWeek >= rules.per_week ? t("weekFull") : ""}</span>}
                </ActionForm>
              )}
              {st === "yours" && <span className="muted">{x?.booking_id === changeBooking?.id ? t("currentBooking") : t("viewBooking")}</span>}
              {st === "closed" && <span className="muted">{t("closedHint")}</span>}
              {st === "taken" && <span className="muted">{t("takenHint")}</span>}
            </div>
          );
        })}
      </div>
      <p className="muted">{t("bookFooter", { hours: rules.cancel_hours, minutes: rules.grace_minutes })}</p>
    </>
  );
}
