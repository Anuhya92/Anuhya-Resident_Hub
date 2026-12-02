import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { Card, Empty, PageHead } from "@/components/ui/Card";
import { SectionTabs } from "@/components/shell/SectionTabs";
import { requireActive } from "@/lib/auth";
import { pick } from "@/lib/content";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime, formatDay } from "@/lib/time";
import type { Notice } from "@/lib/types";

export const metadata = { title: "Notices" };
const CATEGORIES = ["general", "laundry", "maintenance", "cleaning", "meeting", "safety"];

export default async function NoticesPage({ searchParams }: { searchParams: Promise<{ cat?: string }> }) {
  await requireActive();
  const t = await getTranslations("community");
  const locale = await getLocale();
  const { cat } = await searchParams;
  const supabase = await createClient();
  let q = supabase.from("notices").select("*").order("pinned", { ascending: false }).order("published_at", { ascending: false });
  if (cat && CATEGORIES.includes(cat)) q = q.eq("category", cat);
  const { data } = await q;
  const notices = (data ?? []) as Notice[];
  return (
    <>
      <PageHead title={t("noticesTitle")} sub={t("noticesSub")} />
      <SectionTabs />
      <div className="tabs" aria-label={t("filter")}>
        <Link href="/community" className={!cat ? "on" : ""}>{t("all")}</Link>
        {CATEGORIES.map((c) => (
          <Link key={c} href={`/community?cat=${c}`} className={cat === c ? "on" : ""}>{t(`categories.${c}`)}</Link>
        ))}
      </div>
      {notices.length === 0 ? <Empty>{t("noNotices")}</Empty> : (
        <div className="stack">
          {notices.map((n) => (
            <Card key={n.id} icon="megaphone" note={n.pinned} title={pick(locale, n.title, n.title_sv)} right={formatDateTime(n.published_at, locale, { day: "numeric", month: "short" })}>
              <div className="wrap-row">
                {n.important && <span className="chip bad">{t("important")}</span>}
                {n.pinned && <span className="chip taken">{t("pinned")}</span>}
                <span className="chip taken">{t(`categories.${n.category}`)}</span>
                {n.expires_on && <span className="muted">{t("until", { date: formatDay(n.expires_on, locale) })}</span>}
              </div>
              <p className="prose-info" style={{ margin: 0 }}>{pick(locale, n.body, n.body_sv)}</p>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
