import { getTranslations } from "next-intl/server";
import { PageHead } from "@/components/ui/Card";
import { SectionTabs } from "@/components/shell/SectionTabs";
import { requireActive } from "@/lib/auth";
import { SettingsLanguage } from "@/components/parts/SettingsLanguage";
import { SettingsAccount } from "@/components/parts/SettingsAccount";
import { SettingsNotifications } from "@/components/parts/SettingsNotifications";

export const metadata = { title: "Settings" };

/** Language, account and notifications on one page. */
export default async function SettingsPage() {
  await requireActive();
  const t = await getTranslations("settings");
  return (
    <>
      <PageHead title={t("pageTitle")} sub={t("pageSub")} />
      <SectionTabs />
      <SettingsLanguage embed />
      <h2>{t("accountTitle")}</h2>
      <SettingsAccount embed />
      <h2>{t("notificationsTitle")}</h2>
      <SettingsNotifications embed />
    </>
  );
}
