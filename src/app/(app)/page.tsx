import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { Card } from "@/components/ui/Card";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { HeroArt } from "@/components/HeroArt";
import { Icon } from "@/components/Icon";
import { requireActive } from "@/lib/auth";
import { pick } from "@/lib/content";
import { createClient } from "@/lib/supabase/server";
import { getLaundryRules, getSlots, slotLabel, type BuildingSettings } from "@/lib/data";
import { canCancel, formatDateTime, formatDay, minutesNowStockholm, todayStockholm } from "@/lib/time";
import type { Booking, ChatMessage, ChatRoom, Machine, Meeting, Notice } from "@/lib/types";
import { cancelBooking } from "./laundry/actions";

export default async function HomePage() {
  const profile = await requireActive();
  const supabase = await createClient();
  const locale = await getLocale();
  const t = await getTranslations("home");
  const tl = await getTranslations("laundry");
  const today = todayStockholm();
  const [slots, laundryRules] = await Promise.all([getSlots(), getLaundryRules()]);

  const [bookingsRes, noticeRes, meetingRes, machinesRes, roomRes, building] = await Promise.all([
    supabase.from("bookings").select("*").eq("status", "active").gte("date", today).order("date").order("slot_id").limit(3),
    supabase.from("notices").select("*").eq("important", true).order("pinned", { ascending: false }).order("published_at", { ascending: false }).limit(1),
    supabase.from("meetings").select("*, meeting_rsvps(answer)").gte("starts_at", new Date().toISOString()).order("starts_at").limit(1),
    supabase.from("laundry_machines").select("*").neq("status", "ok").order("sort"),
    supabase.from("chat_rooms").select("*, chat_messages(body, sender_flat, created_at, hidden)").order("last_message_at", { ascending: false }).limit(1),
    supabase.from("app_settings").select("value").eq("key", "building").maybeSingle(),
  ]);

  const bookings = (bookingsRes.data ?? []) as Booking[];
  const nowMin = minutesNowStockholm();
  const next = bookings.find((b) => b.date > today || Number(slots.find((s) => s.id === b.slot_id)?.end_time.slice(0, 2)) * 60 > nowMin);
  const nextSlot = next ? slots.find((s) => s.id === next.slot_id) : undefined;
  const canManageBooking = Boolean(next && nextSlot && !next.checked_in_at && canCancel(next.date, nextSlot.start_time, laundryRules.cancel_hours));
  const notice = (noticeRes.data?.[0] ?? null) as Notice | null;
  const meeting = (meetingRes.data?.[0] ?? null) as (Meeting & { meeting_rsvps: { answer: string }[] }) | null;
  const machines = (machinesRes.data ?? []) as Machine[];
  const room = roomRes.data?.[0] as (ChatRoom & { chat_messages: ChatMessage[] }) | undefined;
  const lastMsg = room?.chat_messages?.sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
  const buildingName = (building.data?.value as BuildingSettings | null)?.name ?? "Brf Lindgården";
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone: "Europe/Stockholm" }).format(new Date()));
  const greeting = hour < 5 ? t("greetingEvening") : hour < 10 ? t("greetingMorning") : hour < 18 ? t("greetingDay") : t("greetingEvening");
  const firstName = profile.full_name.split(" ")[0];
  const meetingAnswered = Boolean(meeting?.meeting_rsvps?.length);

  return (
    <>
      <section className="hero-card">
        <div className="hero-txt">
          <div className="muted">
            {formatDay(today, locale, { weekday: "long", day: "numeric", month: "long" })} · {buildingName} · {t("flat", { flat: profile.flat_id ?? "–" })}
          </div>
          <h1>{greeting}, {firstName}</h1>
          <div className="lead">{t("welcomeTagline")}</div>
        </div>
        <HeroArt flat={profile.flat_id} label={t("heroLabel", { flat: profile.flat_id ?? "" })} />
      </section>

      <Card className="home-booking">
        <div className="muted">{t("nextLaundryTime")}</div>
        {next && nextSlot ? (
          <div className="big">{next.date === today ? `${t("todayLabel")} · ` : `${formatDay(next.date, locale)} · `}{slotLabel(nextSlot)}</div>
        ) : <div className="big">{t("nothingBooked")}</div>}
        {machines.length > 0 && <div className="muted">{t("machinesOut", { machines: machines.map((m) => m.name).join(", ") })}</div>}
        <div className="wrap-row">
          {next ? <>
            {next.date === today && <Link className="btn" href="/laundry/check-in">{t("checkIn")}</Link>}
            {canManageBooking && <Link className="btn s" href={`/laundry/book?change=${next.id}&day=${next.date}`}>{tl("modify")}</Link>}
            {canManageBooking && <ActionForm action={cancelBooking} className="inline-form">
              <input type="hidden" name="id" value={next.id} />
              <SubmitButton className="btn d">{tl("cancel")}</SubmitButton>
            </ActionForm>}
            {!canManageBooking && <Link className="btn s" href="/laundry/bookings">{t("viewBooking")}</Link>}
          </> : <Link className="btn" href="/laundry/book">{t("bookSlot")}</Link>}
        </div>
      </Card>

      <Card className="home-for-you" title={t("forYou")}>
        <div className="list">
          {notice && <div className="li">
            <span className="ch"><span className="ic"><Icon name="megaphone" /></span></span>
            <div className="grow"><b>{pick(locale, notice.title, notice.title_sv)}</b><div className="muted">{t("importantNotice")} · {formatDateTime(notice.published_at, locale, { day: "numeric", month: "short" })}</div></div>
            <Link className="link" href="/community">{t("read")}</Link>
          </div>}
          {meeting && !meetingAnswered && <div className="li">
            <span className="ch"><span className="ic"><Icon name="calendar" /></span></span>
            <div className="grow"><b>{pick(locale, meeting.title, meeting.title_sv)}, {formatDateTime(meeting.starts_at, locale, { day: "numeric", month: "long" })}</b><div className="muted">{t("rsvpPending")}</div></div>
            <Link className="link" href="/community/meetings">{t("reply")}</Link>
          </div>}
          {lastMsg && <div className="li">
            <span className="ch"><span className="ic"><Icon name="messages" /></span></span>
            <div className="grow"><b>{t("flatChat")}</b><div className="muted">{lastMsg.hidden ? t("removed") : lastMsg.body}</div></div>
            <Link className="link" href={room ? `/messages/${room.id}` : "/messages"}>{t("openChat")}</Link>
          </div>}
          {!notice && (!meeting || meetingAnswered) && !lastMsg && <div className="muted">{t("nothingForYou")}</div>}
        </div>
      </Card>
    </>
  );
}
