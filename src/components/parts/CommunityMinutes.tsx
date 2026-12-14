import type { MeetingMinutes } from "@/lib/types";
import { getLocale, getTranslations } from "next-intl/server";
import { Card, Empty, PageHead } from "@/components/ui/Card";
import { SectionTabs } from "@/components/shell/SectionTabs";
import { requireActive } from "@/lib/auth";
import { pick } from "@/lib/content";
import { createClient } from "@/lib/supabase/server";
import { formatDay } from "@/lib/time";

export async function CommunityMinutes({ embed = false }: { embed?: boolean }) {
  await requireActive();
  const t = await getTranslations("community");
  const locale = await getLocale();
  const supabase = await createClient();
  const { data } = await supabase.from("meeting_minutes").select("*").order("held_on", { ascending: false });
  const rows = (data ?? []) as MeetingMinutes[];
  return (
    <>
      {!embed && <PageHead title={t("minutesTitle")} sub={t("minutesSub")} />}
      {!embed && <SectionTabs />}
      {rows.length === 0 ? <Empty>{t("noMinutes")}</Empty> : (
        <div className="grid2">
          {rows.map((r) => (
            <Card key={r.id} icon="book" title={pick(locale, r.title, r.title_sv)} right={formatDay(r.held_on, locale, { day: "numeric", month: "short", year: "numeric" })}>
              <p className="muted" style={{ margin: 0 }}>{pick(locale, r.summary, r.summary_sv)}</p>
              {r.file_url && <a className="link mt" href={r.file_url} target="_blank" rel="noreferrer">{t("openMinutes")} ↗</a>}
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
