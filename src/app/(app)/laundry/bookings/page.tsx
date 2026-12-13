import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { Card, Chip, Empty, PageHead } from "@/components/ui/Card";
import { SectionTabs } from "@/components/shell/SectionTabs";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { requireActive } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getLaundryRules, getSlots, slotLabel } from "@/lib/data";
import { canCancel, formatDay, stockholmInstant, todayStockholm } from "@/lib/time";
import type { Booking } from "@/lib/types";
import { cancelBooking } from "../actions";

export const metadata = { title: "My bookings" };

export default async function MyBookings() {
  await requireActive();
  const t = await getTranslations("laundry");
  const locale = await getLocale();
  const supabase = await createClient();
  const today = todayStockholm();
  const [slots, rules] = await Promise.all([getSlots(), getLaundryRules()]);
  const [{ data: upcoming }, { data: past }] = await Promise.all([
    supabase.from("bookings").select("*").eq("status", "active").gte("date", today).order("date").order("slot_id"),
    supabase.from("bookings").select("*").or(`status.neq.active,date.lt.${today}`).order("date", { ascending: false }).limit(15),
  ]);
  const now = new Date();
  const up = ((upcoming ?? []) as Booking[]).filter((b) => stockholmInstant(b.date, slots.find((s) => s.id === b.slot_id)!.end_time) > now);
  return (
    <>
      <PageHead title={t("myBookingsTitle")} sub={t("myBookingsSub", { hours: rules.cancel_hours })} />
      <SectionTabs />
      <Card icon="laundry" title={t("upcoming")}>
        {up.length === 0 ? (
          <Empty>{t("noUpcoming")} <Link className="link" href="/laundry/book">{t("bookSlot")}</Link></Empty>
        ) : (
          <div className="list">
            {up.map((b) => {
              const s = slots.find((x) => x.id === b.slot_id)!;
              const cancellable = canCancel(b.date, s.start_time, rules.cancel_hours);
              return (
                <div className="li" key={b.id} style={{ flexWrap: "wrap" }}>
                  <div className="grow">
                    <b>{formatDay(b.date, locale, { weekday: "long", day: "numeric", month: "long" })} · {slotLabel(s)}</b>
                    <div className="muted">{t("bookingId")}: <span className="kbd">{b.code}</span>{b.checked_in_at ? ` · ${t("checkedInShort")}` : ""}</div>
                  </div>
                  {cancellable ? (
                    <>
                      <Link className="btn s sm" href={`/laundry/book?change=${b.id}&day=${b.date}`}>{t("modify")}</Link>
                      <ActionForm action={cancelBooking} className="inline-form">
                        <input type="hidden" name="id" value={b.id} />
                        <SubmitButton className="btn d sm">{t("cancel")}</SubmitButton>
                      </ActionForm>
                    </>
                  ) : (
                    <span className="muted">{t("tooLateToCancel", { hours: rules.cancel_hours })}</span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>
      <Card icon="log" title={t("history")}>
        {(past ?? []).length === 0 ? <Empty>{t("noHistory")}</Empty> : (
          <div className="scroll">
            <table className="tb">
              <thead><tr><th>{t("date")}</th><th>{t("time")}</th><th>{t("bookingId")}</th><th>{t("status")}</th></tr></thead>
              <tbody>
                {((past ?? []) as Booking[]).map((b) => (
                  <tr key={b.id}>
                    <td>{formatDay(b.date, locale)}</td>
                    <td>{slotLabel(slots.find((s) => s.id === b.slot_id)!)}</td>
                    <td className="kbd" style={{ background: "none" }}>{b.code}</td>
                    <td><Chip kind={b.status === "completed" || b.status === "active" ? "good" : b.status === "no_show" ? "bad" : "taken"}>{t(`bookingStatus.${b.status === "active" ? "completed" : b.status}`)}</Chip></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
