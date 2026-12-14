import { getTranslations } from "next-intl/server";
import { PageHead } from "@/components/ui/Card";
import { SectionTabs } from "@/components/shell/SectionTabs";
import { requireActive } from "@/lib/auth";
import { InfoRules } from "@/components/parts/InfoRules";
import { InfoBuilding } from "@/components/parts/InfoBuilding";
import { InfoApp } from "@/components/parts/InfoApp";

export const metadata = { title: "Information" };

/** House rules, the building and the app QR code on one page. */
export default async function InformationPage() {
  await requireActive();
  const t = await getTranslations("information");
  return (
    <>
      <PageHead title={t("pageTitle")} sub={t("pageSub")} />
      <SectionTabs />
      <InfoRules embed />
      <h2>{t("buildingTitle")}</h2>
      <InfoBuilding embed />
      <h2>{t("appTitle")}</h2>
      <InfoApp embed />
    </>
  );
}
