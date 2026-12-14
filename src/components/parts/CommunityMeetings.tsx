import { getLocale, getTranslations } from "next-intl/server";
import { Card, Empty, PageHead } from "@/components/ui/Card";
import { SectionTabs } from "@/components/shell/SectionTabs";
import { ActionForm } from "@/components/ui/ActionForm";
import { requireActive } from "@/lib/auth";
import { pick } from "@/lib/content";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/time";
import type { Meeting } from "@/lib/types";
import { rsvp } from "@/app/(app)/community/actions";

export async function CommunityMeetings({ embed = false }: { embed?: boolean }) {
  await requireActive();
  const t = await getTranslations("community");
  const locale = await getLocale();
  const supabase = await createClient();
  const { data } = await supabase.from("meetings").select("*, meeting_rsvps(answer)").gte("starts_at", new Date(Date.now() - 6 * 3600_000).toISOString()).order("starts_at");
  const meetings = (data ?? []) as (Meeting & { meeting_rsvps: { answer: string }[] })[];
  return (
    <>
      {!embed && <PageHead title={t("meetingsTitle")} sub={t("meetingsSub")} />}
      {!embed && <SectionTabs />}
      {meetings.length === 0 ? <Empty>{t("noMeetings")}</Empty> : (
        <div className="stack">
          {meetings.map((m) => {
            const answer = m.meeting_rsvps?.[0]?.answer;
            return (
              <Card key={m.id} icon="calendar" title={pick(locale, m.title, m.title_sv)} right={m.location}>
                <div className="big">{formatDateTime(m.starts_at, locale, { weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" })}</div>
                {(m.agenda || m.agenda_sv) && (
                  <details>
                    <summary className="link">{t("agenda")}</summary>
                    <p className="prose-info">{pick(locale, m.agenda, m.agenda_sv)}</p>
                  </details>
                )}
                {m.documents_url && <a className="link" href={m.documents_url} target="_blank" rel="noreferrer">{t("documents")} ↗</a>}
                <div>
                  <div className="muted" style={{ marginBottom: 6 }}>{t("rsvpQuestion")}{answer ? ` · ${t("yourAnswer", { answer: t(`answers.${answer}`) })}` : ""}</div>
                  <ActionForm action={rsvp} className="wrap-row">
                    <input type="hidden" name="meeting_id" value={m.id} />
                    {(["yes", "maybe", "no"] as const).map((a) => (
                      <button key={a} type="submit" name="answer" value={a} className={`btn sm${answer === a ? "" : " s"}`} aria-pressed={answer === a}>
                        {t(`answers.${a}`)}
                      </button>
                    ))}
                  </ActionForm>
                </div>
              </Card>
            );
          })}
        </div>
      )}
      <p className="muted">{t("rsvpNote")}</p>
    </>
  );
}
