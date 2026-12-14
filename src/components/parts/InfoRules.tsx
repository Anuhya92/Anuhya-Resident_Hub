import { getLocale, getTranslations } from "next-intl/server";
import { Card, Empty, PageHead } from "@/components/ui/Card";
import { Markdown } from "@/components/ui/Markdown";
import { SectionTabs } from "@/components/shell/SectionTabs";
import { requireActive } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { InfoPage } from "@/lib/types";


export async function InfoRules({ embed = false }: { embed?: boolean }) {
  await requireActive();
  const t = await getTranslations("information");
  const locale = await getLocale();
  const supabase = await createClient();
  const { data } = await supabase.from("info_pages").select("*").eq("kind", "rules").order("sort");
  const pages = (data ?? []) as InfoPage[];
  return (
    <>
      {!embed && <PageHead title={t("rulesTitle")} sub={t("rulesSub")} />}
      {!embed && <SectionTabs />}
      {pages.length === 0 ? <Empty>{t("noPages")}</Empty> : (
        <div className="grid2">
          {pages.map((p) => (
            <Card key={p.slug} icon={p.slug.includes("laundry") ? "laundry" : "book"} title={locale === "sv" ? p.title_sv : p.title_en}>
              <Markdown text={locale === "sv" ? p.body_sv : p.body_en} />
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
