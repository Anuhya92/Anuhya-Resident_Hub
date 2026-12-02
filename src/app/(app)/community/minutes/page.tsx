import { getLocale, getTranslations } from "next-intl/server";
import { Card, Empty, PageHead } from "@/components/ui/Card";
import { SectionTabs } from "@/components/shell/SectionTabs";
import { requireActive } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDay } from "@/lib/time";

export const metadata = { title: "Meeting minutes" };

export default async function MinutesPage() {
  await requireActive();
  const t = await getTranslations("community");
  const locale = await getLocale();
  const supabase = await createClient();
  const { data } = await supabase.from("meeting_minutes").select("*").order("held_on", { ascending: false });
  const rows = (data ?? []) as { id: string; title: string; summary: string; file_url: string | null; held_on: string }[];
  return (
    <>
      <PageHead title={t("minutesTitle")} sub={t("minutesSub")} />
      <SectionTabs />
      {rows.length === 0 ? <Empty>{t("noMinutes")}</Empty> : (
        <div className="grid2">
          {rows.map((r) => (
            <Card key={r.id} icon="book" title={r.title} right={formatDay(r.held_on, locale, { day: "numeric", month: "short", year: "numeric" })}>
              <p className="muted" style={{ margin: 0 }}>{r.summary}</p>
              {r.file_url && <a className="link mt" href={r.file_url} target="_blank" rel="noreferrer">{t("openMinutes")} ↗</a>}
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
