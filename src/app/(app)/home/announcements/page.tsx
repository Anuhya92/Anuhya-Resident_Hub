import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { Card, Empty, PageHead } from "@/components/ui/Card";
import { SectionTabs } from "@/components/shell/SectionTabs";
import { requireActive } from "@/lib/auth";
import { pick } from "@/lib/content";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/time";
import type { Notice } from "@/lib/types";

export const metadata = { title: "Announcements" };

export default async function AnnouncementsPage() {
  await requireActive();
  const t = await getTranslations("home");
  const tc = await getTranslations("community");
  const locale = await getLocale();
  const supabase = await createClient();
  const { data } = await supabase.from("notices").select("*").or("important.eq.true,pinned.eq.true").order("published_at", { ascending: false }).limit(10);
  const notices = (data ?? []) as Notice[];
  return (
    <>
      <PageHead title={t("announcementsTitle")} sub={t("announcementsSub")} />
      <SectionTabs />
      {notices.length === 0 ? <Empty>{t("noNotices")}</Empty> : (
        <div className="grid2">
          {notices.map((n) => (
            <Card key={n.id} icon="megaphone" note={n.important} title={pick(locale, n.title, n.title_sv)} right={formatDateTime(n.published_at, locale, { day: "numeric", month: "short" })}>
              <div className="wrap-row">
                {n.important && <span className="chip bad">{tc("important")}</span>}
                {n.pinned && <span className="chip taken">{tc("pinned")}</span>}
                <span className="chip taken">{tc(`categories.${n.category}`)}</span>
              </div>
              <p className="prose-info" style={{ margin: 0 }}>{pick(locale, n.body, n.body_sv)}</p>
            </Card>
          ))}
        </div>
      )}
      <Link href="/community" className="link">{t("allNotices")} →</Link>
    </>
  );
}
