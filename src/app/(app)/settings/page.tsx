import { getLocale, getTranslations } from "next-intl/server";
import { Card, PageHead } from "@/components/ui/Card";
import { SectionTabs } from "@/components/shell/SectionTabs";
import { LanguageButtons } from "./LanguageButtons";
import { requireActive } from "@/lib/auth";

export const metadata = { title: "Language" };

export default async function SettingsPage() {
  await requireActive();
  const t = await getTranslations("settings");
  const locale = await getLocale();
  return (
    <>
      <PageHead title={t("languageTitle")} sub={t("languageSub")} />
      <SectionTabs />
      <Card icon="settings" title={t("language")}>
        <LanguageButtons current={locale as "sv" | "en"} />
        <p className="muted" style={{ margin: 0 }}>{t("languageNote")}</p>
      </Card>
    </>
  );
}
