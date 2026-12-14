import { getLocale, getTranslations } from "next-intl/server";
import { Card, Chip, Empty, PageHead } from "@/components/ui/Card";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getLaundryRules, getSlots, slotLabel } from "@/lib/data";
import { addDays, formatDay, todayStockholm } from "@/lib/time";
import type { Booking } from "@/lib/types";
import { blockRoom, removeBlock, saveLaundrySettings } from "@/app/(admin)/admin/actions";

export async function AdminLaundry({ embed = false }: { embed?: boolean }) {
  await requireAdmin("laundry");
  const t = await getTranslations("admin");
  const tl = await getTranslations("laundry");
  const locale = await getLocale();
  const db = await createClient();
  const today = todayStockholm();
  const [slots, rules] = await Promise.all([getSlots(), getLaundryRules()]);
  const [{ data: b }, { data: blocks }] = await Promise.all([
    db.from("bookings").select("*").gte("date", today).lte("date", addDays(today, 14)).in("status", ["active", "completed"]).order("date").order("slot_id"),
    db.from("maintenance_blocks").select("*").gte("date", today).order("date"),
  ]);
  return (
    <>
      {!embed && <PageHead title={t("laundryTitle")} sub={t("laundrySub")} />}
      <div className="grid2">
        <Card icon="calendar" title={t("upcomingBookings")}>
          {(b ?? []).length === 0 ? <Empty>{t("none")}</Empty> : (
            <div className="scroll"><table className="tb">
              <thead><tr><th>{tl("date")}</th><th>{tl("time")}</th><th>{t("flat")}</th><th>{tl("bookingId")}</th><th>{tl("status")}</th></tr></thead>
              <tbody>{((b ?? []) as Booking[]).map((x) => (
                <tr key={x.id}><td>{formatDay(x.date, locale)}</td><td>{slotLabel(slots.find((s) => s.id === x.slot_id)!)}</td><td>{x.flat_id}</td><td className="kbd" style={{ background: "none" }}>{x.code}</td>
                  <td>{x.checked_in_at ? <Chip kind="good">{tl("checkedInShort")}</Chip> : <Chip kind="yours">{tl("state.yours")}</Chip>}</td></tr>
              ))}</tbody>
            </table></div>
          )}
        </Card>
        <Card icon="warning" warn title={t("closeRoom")}>
          <ActionForm action={blockRoom} resetOnSuccess>
            <label className="f">{tl("date")}<input className="t" type="date" name="date" min={today} required /></label>
            <label className="f">{t("sessionLabel")}
              <select className="t" name="slot" defaultValue=""><option value="">{t("wholeDay")}</option>{slots.map((s) => <option key={s.id} value={s.id}>{slotLabel(s)}</option>)}</select>
            </label>
            <label className="f">{t("reason")}<input className="t" name="reason" required maxLength={200} /></label>
            <SubmitButton className="btn d">{t("closeAndNotify")}</SubmitButton>
          </ActionForm>
          <p className="muted" style={{ margin: 0 }}>{t("closeNote")}</p>
          {(blocks ?? []).length > 0 && (
            <div className="list">{(blocks ?? []).map((x: { id: string; date: string; slot_id: number | null; reason: string }) => (
              <div className="li" key={x.id}>
                <div className="grow"><b>{formatDay(x.date, locale)}{x.slot_id ? ` · ${slotLabel(slots.find((s) => s.id === x.slot_id)!)}` : ""}</b><div className="muted">{x.reason}</div></div>
                <ActionForm action={removeBlock} className="inline-form"><input type="hidden" name="id" value={x.id} /><SubmitButton className="btn s sm">{t("reopenRoom")}</SubmitButton></ActionForm>
              </div>
            ))}</div>
          )}
        </Card>
        <Card icon="settings" title={t("rules")}>
          <ActionForm action={saveLaundrySettings}>
            <label className="check"><input type="checkbox" name="open" defaultChecked={rules.open} /><span>{t("roomOpen")}</span></label>
            <label className="f">{t("daysAhead")}<input className="t" type="number" name="days_ahead" min={1} max={90} defaultValue={rules.days_ahead} /></label>
            <label className="f">{t("perWeek")}<input className="t" type="number" name="per_week" min={1} max={7} defaultValue={rules.per_week} /></label>
            <label className="f">{t("cancelHours")}<input className="t" type="number" name="cancel_hours" min={0} max={48} defaultValue={rules.cancel_hours} /></label>
            <label className="f">{t("graceMinutes")}<input className="t" type="number" name="grace_minutes" min={5} max={60} defaultValue={rules.grace_minutes} /></label>
            <SubmitButton className="btn">{t("save")}</SubmitButton>
          </ActionForm>
        </Card>
      </div>
    </>
  );
}
