import { getLocale, getTranslations } from "next-intl/server";
import { Card, Empty, PageHead } from "@/components/ui/Card";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { requireAdmin } from "@/lib/auth";
import { pick } from "@/lib/content";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime, formatDay } from "@/lib/time";
import type { Meeting, MeetingMinutes, Notice } from "@/lib/types";
import { createMeeting, createMinutes, createNotice } from "@/app/(admin)/admin/actions";
import { DeleteButton } from "@/app/(admin)/admin/Delete";

const CATS = ["general", "laundry", "maintenance", "cleaning", "meeting", "safety"];

export async function AdminCommunity({ embed = false }: { embed?: boolean }) {
  await requireAdmin("community");
  const t = await getTranslations("admin");
  const tc = await getTranslations("community");
  const locale = await getLocale();
  const db = await createClient();
  const [{ data: n }, { data: m }, { data: mm }] = await Promise.all([
    db.from("notices").select("*").order("published_at", { ascending: false }).limit(20),
    db.from("meetings").select("*, meeting_rsvps(answer)").order("starts_at", { ascending: false }).limit(10),
    db.from("meeting_minutes").select("*").order("held_on", { ascending: false }).limit(10),
  ]);
  const rsvp = (x: { answer: string }[], a: string) => x.filter((r) => r.answer === a).length;
  return (
    <>
      {!embed && <PageHead title={t("communityTitle")} sub={t("communitySub")} />}
      <div className="grid2">
        <Card icon="megaphone" title={t("newNotice")}>
          <ActionForm action={createNotice} resetOnSuccess>
            <label className="f">{t("titleSv")}<input className="t" name="title_sv" maxLength={140} /></label>
            <label className="f">{t("titleEn")}<input className="t" name="title" maxLength={140} /></label>
            <label className="f">{t("category")}<select className="t" name="category">{CATS.map((c) => <option key={c} value={c}>{tc(`categories.${c}`)}</option>)}</select></label>
            <label className="f">{t("textSv")}<textarea className="t" name="body_sv" /></label>
            <label className="f">{t("textEn")}<textarea className="t" name="body" /></label>
            <p className="muted" style={{ margin: 0 }}>{t("bilingualNote")}</p>
            <label className="f">{t("expires")}<input className="t" type="date" name="expires_on" /></label>
            <label className="check"><input type="checkbox" name="important" /><span>{t("importantEmail")}</span></label>
            <label className="check"><input type="checkbox" name="pinned" /><span>{t("pin")}</span></label>
            <SubmitButton className="btn">{t("publish")}</SubmitButton>
          </ActionForm>
        </Card>
        <Card icon="calendar" title={t("newMeeting")}>
          <ActionForm action={createMeeting} resetOnSuccess>
            <label className="f">{t("titleSv")}<input className="t" name="title_sv" /></label>
            <label className="f">{t("titleEn")}<input className="t" name="title" /></label>
            <label className="f">{t("startsAt")}<input className="t" type="datetime-local" name="starts_at" required /></label>
            <label className="f">{t("location")}<input className="t" name="location" required /></label>
            <label className="f">{t("agendaSv")}<textarea className="t" name="agenda_sv" /></label>
            <label className="f">{t("agendaEn")}<textarea className="t" name="agenda" /></label>
            <label className="f">{t("documentsUrl")}<input className="t" type="url" name="documents_url" /></label>
            <SubmitButton className="btn">{t("publish")}</SubmitButton>
          </ActionForm>
        </Card>
        <Card icon="book" title={t("newMinutes")}>
          <ActionForm action={createMinutes} resetOnSuccess>
            <label className="f">{t("titleSv")}<input className="t" name="title_sv" /></label>
            <label className="f">{t("titleEn")}<input className="t" name="title" /></label>
            <label className="f">{t("heldOn")}<input className="t" type="date" name="held_on" required /></label>
            <label className="f">{t("summarySv")}<textarea className="t" name="summary_sv" /></label>
            <label className="f">{t("summaryEn")}<textarea className="t" name="summary" /></label>
            <label className="f">{t("fileUrl")}<input className="t" type="url" name="file_url" /></label>
            <SubmitButton className="btn">{t("publish")}</SubmitButton>
          </ActionForm>
        </Card>
        <Card icon="log" title={t("published")}>
          {!(n ?? []).length && !(m ?? []).length && !(mm ?? []).length && <Empty>{t("none")}</Empty>}
          <div className="list">
            {((n ?? []) as Notice[]).map((x) => (
              <div className="li" key={x.id}><div className="grow"><b>{pick(locale, x.title, x.title_sv)}</b><div className="muted">{tc(`categories.${x.category}`)} · {formatDay(x.published_at.slice(0, 10), locale)}</div></div><DeleteButton table="notices" id={x.id} /></div>
            ))}
            {((m ?? []) as (Meeting & { meeting_rsvps: { answer: string }[] })[]).map((x) => (
              <div className="li" key={x.id}><div className="grow"><b>{pick(locale, x.title, x.title_sv)}</b><div className="muted">{formatDateTime(x.starts_at, locale)} · {t("rsvpCounts", { yes: rsvp(x.meeting_rsvps, "yes"), maybe: rsvp(x.meeting_rsvps, "maybe"), no: rsvp(x.meeting_rsvps, "no") })}</div></div><DeleteButton table="meetings" id={x.id} /></div>
            ))}
            {((mm ?? []) as MeetingMinutes[]).map((x) => (
              <div className="li" key={x.id}><div className="grow"><b>{pick(locale, x.title, x.title_sv)}</b><div className="muted">{t("minutes")} · {formatDay(x.held_on, locale)}</div></div><DeleteButton table="meeting_minutes" id={x.id} /></div>
            ))}
          </div>
        </Card>
      </div>
    </>
  );
}
