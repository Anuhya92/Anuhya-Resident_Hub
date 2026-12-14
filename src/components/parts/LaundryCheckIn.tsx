import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { Card, PageHead } from "@/components/ui/Card";
import { Icon } from "@/components/Icon";
import { SectionTabs } from "@/components/shell/SectionTabs";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { requireActive } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getLaundryRules, getSlots, slotLabel } from "@/lib/data";
import { formatDateTime, stockholmInstant, todayStockholm } from "@/lib/time";
import type { Booking } from "@/lib/types";
import { checkIn } from "@/app/(app)/laundry/actions";

export async function LaundryCheckIn({ embed = false }: { embed?: boolean }) {
  await requireActive();
  const t = await getTranslations("laundry");
  const locale = await getLocale();
  const supabase = await createClient();
  const today = todayStockholm();
  const [slots, rules] = await Promise.all([getSlots(), getLaundryRules()]);
  const { data } = await supabase.from("bookings").select("*").eq("date", today).in("status", ["active", "completed"]).order("slot_id");
  const now = new Date();
  const booking = ((data ?? []) as Booking[]).find((b) => stockholmInstant(b.date, slots.find((s) => s.id === b.slot_id)!.end_time) > now);
  const slot = booking ? slots.find((s) => s.id === booking.slot_id)! : null;
  const opens = booking && slot ? new Date(stockholmInstant(booking.date, slot.start_time).getTime() - 10 * 60_000) : null;
  const closes = booking && slot ? new Date(stockholmInstant(booking.date, slot.start_time).getTime() + rules.grace_minutes * 60_000) : null;
  const windowOpen = opens && closes ? now >= opens && now <= closes : false;

  return (
    <>
      {!embed && <PageHead title={t("checkInTitle")} sub={t("checkInSub", { minutes: rules.grace_minutes })} />}
      {!embed && <SectionTabs />}
      <div className="grid2">
        <Card icon="qr" title={t("todaysBooking")}>
          {!booking || !slot ? (
            <>
              <div className="muted">{t("noBookingToday")}</div>
              <Link className="btn mt" href="/laundry/book">{t("bookSlot")}</Link>
            </>
          ) : booking.checked_in_at ? (
            <>
              <div className="big">{slotLabel(slot)}</div>
              <div className="msg-ok">{t("alreadyCheckedIn", { time: formatDateTime(booking.checked_in_at, locale, { hour: "2-digit", minute: "2-digit" }) })}</div>
            </>
          ) : (
            <>
              <div className="big">{slotLabel(slot)}</div>
              <div className="muted">{t("bookingId")}: <span className="kbd">{booking.code}</span></div>
              <div className="muted">
                {t("window", {
                  from: formatDateTime(opens!, locale, { hour: "2-digit", minute: "2-digit" }),
                  to: formatDateTime(closes!, locale, { hour: "2-digit", minute: "2-digit" }),
                })}
              </div>
              <ActionForm action={checkIn} className="stack">
                <SubmitButton className="btn full">{windowOpen ? t("checkInNow") : t("tryCheckIn")}</SubmitButton>
              </ActionForm>
            </>
          )}
        </Card>
        <Card icon="nfc" title={t("atTheDoor")}>
          <div className="sign">
            <Icon name="qr" size={40} />
            <b>{t("signTitle")}</b>
            <span className="muted">{t("signBody")}</span>
          </div>
          <ol className="muted" style={{ margin: 0, paddingLeft: 18 }}>
            <li>{t("signStep1")}</li>
            <li>{t("signStep2")}</li>
            <li>{t("signStep3", { minutes: rules.grace_minutes })}</li>
          </ol>
        </Card>
      </div>
    </>
  );
}
