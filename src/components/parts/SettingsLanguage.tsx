import { getLocale, getTranslations } from "next-intl/server";
import { Card, PageHead } from "@/components/ui/Card";
import { SectionTabs } from "@/components/shell/SectionTabs";
import { LanguageButtons } from "@/app/(app)/settings/LanguageButtons";
import { requireActive } from "@/lib/auth";

export async function SettingsLanguage({ embed = false }: { embed?: boolean }) {
  await requireActive();
  const t = await getTranslations("settings");
  const locale = await getLocale();
  return (
    <>
      {!embed && <PageHead title={t("languageTitle")} sub={t("languageSub")} />}
      {!embed && <SectionTabs />}
      <Card icon="settings" title={t("language")}>
        <LanguageButtons current={locale as "sv" | "en"} />
        <p className="muted" style={{ margin: 0 }}>{t("languageNote")}</p>
      </Card>
    </>
  );
}
