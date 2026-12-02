import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { Card, Empty, PageHead } from "@/components/ui/Card";
import { requireActive } from "@/lib/auth";
import { pick } from "@/lib/content";
import { createClient } from "@/lib/supabase/server";
import type { InfoPage, Meeting, Notice } from "@/lib/types";

export const metadata = { title: "Search" };

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireActive();
  const t = await getTranslations("search");
  const locale = await getLocale();
  const q = ((await searchParams).q ?? "").trim().slice(0, 60).replace(/[%,()*]/g, " ");
  let notices: Notice[] = [], meetings: Meeting[] = [], pages: InfoPage[] = [];
  if (q.length >= 2) {
    const supabase = await createClient();
    const like = `%${q}%`;
    const [a, b, c] = await Promise.all([
      supabase.from("notices").select("*").or(`title.ilike.${like},body.ilike.${like},title_sv.ilike.${like},body_sv.ilike.${like}`).limit(8),
      supabase.from("meetings").select("*").or(`title.ilike.${like},agenda.ilike.${like},title_sv.ilike.${like},agenda_sv.ilike.${like}`).limit(8),
      supabase.from("info_pages").select("*").or(`title_en.ilike.${like},title_sv.ilike.${like},body_en.ilike.${like},body_sv.ilike.${like}`).limit(8),
    ]);
    notices = (a.data ?? []) as Notice[]; meetings = (b.data ?? []) as Meeting[]; pages = (c.data ?? []) as InfoPage[];
  }
  const none = !notices.length && !meetings.length && !pages.length;
  return (
    <>
      <PageHead title={t("title")} sub={q ? t("resultsFor", { q }) : t("hint")} />
      {q.length >= 2 && none && <Empty>{t("none")}</Empty>}
      {notices.length > 0 && (
        <Card icon="megaphone" title={t("notices")}>
          <div className="list">{notices.map((n) => <Link key={n.id} href="/community" className="li"><div className="grow"><b>{pick(locale, n.title, n.title_sv)}</b><div className="muted">{pick(locale, n.body, n.body_sv).slice(0, 120)}</div></div></Link>)}</div>
        </Card>
      )}
      {meetings.length > 0 && (
        <Card icon="calendar" title={t("meetings")}>
          <div className="list">{meetings.map((m) => <Link key={m.id} href="/community/meetings" className="li"><div className="grow"><b>{pick(locale, m.title, m.title_sv)}</b><div className="muted">{m.location}</div></div></Link>)}</div>
        </Card>
      )}
      {pages.length > 0 && (
        <Card icon="information" title={t("info")}>
          <div className="list">{pages.map((p) => <Link key={p.slug} href={p.kind === "building" ? "/information/building" : p.kind === "guide" ? "/information/app" : "/information"} className="li"><div className="grow"><b>{locale === "sv" ? p.title_sv : p.title_en}</b></div></Link>)}</div>
        </Card>
      )}
    </>
  );
}
