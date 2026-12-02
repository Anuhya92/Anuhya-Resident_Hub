import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { Card, Chip } from "@/components/ui/Card";
import { HeroArt } from "@/components/HeroArt";
import { Icon } from "@/components/Icon";
import { SectionTabs } from "@/components/shell/SectionTabs";
import { requireActive } from "@/lib/auth";
import { pick } from "@/lib/content";
import { createClient } from "@/lib/supabase/server";
import { getSetting, getSlots, slotLabel, type BuildingSettings } from "@/lib/data";
import { formatDateTime, formatDay, minutesNowStockholm, todayStockholm } from "@/lib/time";
import type { Availability, Booking, ChatMessage, ChatRoom, Machine, Meeting, Notice } from "@/lib/types";

export default async function HomePage() {
  const profile = await requireActive();
  const supabase = await createClient();
  const locale = await getLocale();
  const t = await getTranslations("home");
  const tl = await getTranslations("laundry");
  const today = todayStockholm();
  const slots = await getSlots();

  const [bookingsRes, availRes, noticeRes, meetingRes, feeRes, machinesRes, roomRes, boardRes, building, unreadNotices] = await Promise.all([
    supabase.from("bookings").select("*").eq("status", "active").gte("date", today).order("date").order("slot_id").limit(3),
    supabase.rpc("slot_availability", { p_from: today, p_to: today }),
    supabase.from("notices").select("*").order("pinned", { ascending: false }).order("published_at", { ascending: false }).limit(1),
    supabase.from("meetings").select("*, meeting_rsvps(answer)").gte("starts_at", new Date().toISOString()).order("starts_at").limit(1),
    supabase.rpc("my_fee"),
    supabase.from("laundry_machines").select("*").order("sort"),
    supabase.from("chat_rooms").select("*, chat_messages(body, sender_flat, created_at, hidden)").order("last_message_at", { ascending: false }).limit(1),
    supabase.from("board_members").select("*").order("sort").limit(1),
    getSetting<BuildingSettings>("building"),
    supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", profile.id).eq("kind", "notice").is("read_at", null),
  ]);

  const bookings = (bookingsRes.data ?? []) as Booking[];
  const nowMin = minutesNowStockholm();
  const next = bookings.find((b) => b.date > today || Number(slots.find((s) => s.id === b.slot_id)?.end_time.slice(0, 2)) * 60 > nowMin);
  const nextSlot = next ? slots.find((s) => s.id === next.slot_id) : undefined;
  const avail = (availRes.data ?? []) as Availability[];
  const notice = (noticeRes.data?.[0] ?? null) as Notice | null;
  const noticeBody = notice ? pick(locale, notice.body, notice.body_sv) : "";
  const meeting = (meetingRes.data?.[0] ?? null) as (Meeting & { meeting_rsvps: { answer: string }[] }) | null;
  const fee = feeRes.data?.[0] as { monthly_sek: number } | undefined;
  const machines = (machinesRes.data ?? []) as Machine[];
  const broken = machines.filter((m) => m.status !== "ok");
  const room = roomRes.data?.[0] as (ChatRoom & { chat_messages: ChatMessage[] }) | undefined;
  const lastMsg = room?.chat_messages?.sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
  const chair = boardRes.data?.[0] as { name: string; role_title: string; phone: string | null; consent: boolean } | undefined;

  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone: "Europe/Stockholm" }).format(new Date()));
  const greeting = hour < 5 ? t("greetingEvening") : hour < 10 ? t("greetingMorning") : hour < 18 ? t("greetingDay") : t("greetingEvening");
  const firstName = profile.full_name.split(" ")[0];
  const newNotices = unreadNotices.count ?? 0;
  const lead =
    next && next.date === today && nextSlot
      ? t("leadLaundryToday", { time: nextSlot.start_time.slice(0, 5), count: newNotices })
      : newNotices > 0
        ? t("leadNotices", { count: newNotices })
        : t("leadDefault");

  const startsIn = next && next.date === today && nextSlot ? Number(nextSlot.start_time.slice(0, 2)) * 60 + Number(nextSlot.start_time.slice(3, 5)) - nowMin : null;
  const now = new Date();
  const monthName = new Intl.DateTimeFormat(locale === "sv" ? "sv-SE" : "en-GB", { month: "long", year: "numeric", timeZone: "Europe/Stockholm" }).format(now);
  const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const dueDate = formatDay(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`, locale, { day: "numeric", month: "long" });

  return (
    <>
      <section className="hero-card">
        <div className="hero-txt">
          <div className="muted">
            {formatDay(today, locale, { weekday: "long", day: "numeric", month: "long", year: "numeric" })} · {building?.name ?? "Brf Lindgården"} · {t("flat", { flat: profile.flat_id ?? "–" })}
          </div>
          <h1>{greeting}, {firstName}</h1>
          <div className="lead">{lead}</div>
          <div className="wrap-row">
            <Link className="btn" href="/laundry/book">{t("bookSlot")}</Link>
            <Link className="btn s" href="/community">{t("seeNotices")}</Link>
          </div>
        </div>
        <HeroArt flat={profile.flat_id} label={t("heroLabel", { flat: profile.flat_id ?? "" })} />
      </section>
      <SectionTabs />
      <div className="grid">
        <Card icon="laundry" title={t("nextBooking")}>
          {next && nextSlot ? (
            <>
              <div className="big">{next.code}</div>
              <div className="muted">
                {formatDay(next.date, locale)} · {slotLabel(nextSlot)}
                {startsIn !== null && startsIn > 0 && (
                  <><br />{t("startsIn", { h: Math.floor(startsIn / 60), m: startsIn % 60 })}</>
                )}
              </div>
              <Link className="btn mt" href="/laundry/bookings">{t("viewBooking")}</Link>
            </>
          ) : (
            <>
              <div className="muted">{t("noBookings")}</div>
              <Link className="btn mt" href="/laundry/book">{t("bookSlot")}</Link>
            </>
          )}
        </Card>
        <Card icon="calendar" title={t("laundryToday")}>
          {slots.map((s) => {
            const st = avail.find((a) => a.slot_id === s.id)?.state ?? "free";
            return (
              <div className="slot" key={s.id}>
                {slotLabel(s)}
                <Chip kind={st}>{tl(`state.${st}`)}</Chip>
              </div>
            );
          })}
          <Link className="link" href="/laundry/book">{t("bookAnotherDay")} →</Link>
        </Card>
        <Card icon="megaphone" title={t("buildingNotice")} note right={notice ? formatDateTime(notice.published_at, locale, { day: "numeric", month: "short" }) : undefined}>
          {notice ? (
            <>
              <h3>{pick(locale, notice.title, notice.title_sv)}</h3>
              <div className="muted">{noticeBody.length > 160 ? noticeBody.slice(0, 157) + "…" : noticeBody}</div>
            </>
          ) : (
            <div className="muted">{t("noNotices")}</div>
          )}
          <Link className="link mt" href="/community">{t("allNotices")} →</Link>
        </Card>
        <Card icon="community" title={t("upcomingMeeting")}>
          {meeting ? (
            <>
              <div className="muted">{formatDateTime(meeting.starts_at, locale, { weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}</div>
              <h3>{pick(locale, meeting.title, meeting.title_sv)}</h3>
              <div className="muted">{meeting.location}</div>
              <div className="row mt" style={{ gap: 8 }}>
                <Link className="btn" style={{ flex: 1 }} href="/community/meetings">
                  {meeting.meeting_rsvps?.[0] ? t("rsvpAnswered", { answer: t(`rsvp.${meeting.meeting_rsvps[0].answer}`) }) : t("rsvp.cta")}
                </Link>
                <Link className="btn s" style={{ flex: 1 }} href="/community/meetings">{t("agenda")}</Link>
              </div>
            </>
          ) : (
            <div className="muted">{t("noMeetings")}</div>
          )}
        </Card>
        <Card icon="fees" title={t("monthlyFee")}>
          <div className="muted" style={{ textTransform: "capitalize" }}>{monthName}</div>
          <div className="big">{t("due", { date: dueDate })}</div>
          <div className="muted">{fee ? t("feeAmount", { amount: fee.monthly_sek.toLocaleString(locale === "sv" ? "sv-SE" : "en-GB") }) : ""} {t("feeHow")}</div>
          <Link className="link mt" href="/fees/payment">{t("paymentInstructions")} →</Link>
        </Card>
        <Card icon="warning" warn={broken.length > 0} title={t("machines")}>
          {broken.length ? (
            broken.map((m) => (
              <div key={m.id}>
                <h3>{t("machineOut", { name: m.name })}</h3>
                {m.note && <div className="muted">{m.note}</div>}
              </div>
            ))
          ) : (
            <h3>{t("allMachinesOk")}</h3>
          )}
          <Link className="btn d mt" href="/laundry/report">{t("reportMachine")}</Link>
        </Card>
        <Card icon="messages" title={t("flatChat")}>
          {room && lastMsg ? (
            <div className="row" style={{ justifyContent: "flex-start", gap: 10 }}>
              <span className="flat">{lastMsg.sender_flat ?? <Icon name="shield" size={16} />}</span>
              <div style={{ minWidth: 0 }}>
                <b style={{ fontSize: 13.5 }}>{lastMsg.sender_flat ? t("flat", { flat: lastMsg.sender_flat }) : t("board")}</b>{" "}
                <span className="muted">· {formatDateTime(lastMsg.created_at, locale, { hour: "2-digit", minute: "2-digit" })}</span>
                <div className="muted" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{lastMsg.hidden ? t("removed") : lastMsg.body}</div>
              </div>
            </div>
          ) : (
            <div className="muted">{t("noChats")}</div>
          )}
          <Link className="link mt" href={room ? `/messages/${room.id}` : "/messages/new"}>{room ? t("openChat") : t("newChat")} →</Link>
        </Card>
        <Card icon="people" title={t("boardContacts")}>
          {chair ? (
            <>
              <div className="muted">{chair.role_title}</div>
              <h3>{chair.name}</h3>
              {chair.consent && chair.phone && (
                <a className="muted" href={`tel:${chair.phone.replace(/[^\d+]/g, "")}`}>
                  <Icon name="phone" size={13} /> {chair.phone}
                </a>
              )}
            </>
          ) : (
            <div className="muted">{t("noBoard")}</div>
          )}
          <Link className="link mt" href="/people/board">{t("allContacts")} →</Link>
        </Card>
        <Card icon="dashboard" title={t("shortcuts")}>
          <div className="grid2" style={{ gap: 8 }}>
            <Link className="btn s sm" href="/laundry/book">{t("bookSlot")}</Link>
            <Link className="btn s sm" href="/messages/new">{t("newChat")}</Link>
            <Link className="btn s sm" href="/information">{t("rules")}</Link>
            <Link className="btn s sm" href="/information/app">{t("appQr")}</Link>
          </div>
        </Card>
      </div>
    </>
  );
}
