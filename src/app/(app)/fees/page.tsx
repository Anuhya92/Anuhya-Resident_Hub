import { getTranslations } from "next-intl/server";
import { PageHead } from "@/components/ui/Card";
import { SectionTabs } from "@/components/shell/SectionTabs";
import { requireActive } from "@/lib/auth";
import { FeeMonthly } from "@/components/parts/FeeMonthly";
import { FeePayment } from "@/components/parts/FeePayment";
import { FeeHistory } from "@/components/parts/FeeHistory";
import { FeeTreasurer } from "@/components/parts/FeeTreasurer";

export const metadata = { title: "Fees" };

/** Monthly fee, how to pay, history and questions on one page. */
export default async function FeesPage() {
  await requireActive();
  const t = await getTranslations("fees");
  return (
    <>
      <PageHead title={t("pageTitle")} sub={t("pageSub")} />
      <SectionTabs />
      <FeeMonthly embed />
      <h2>{t("paymentTitle")}</h2>
      <FeePayment embed />
      <h2>{t("historyTitle")}</h2>
      <FeeHistory embed />
      <h2>{t("treasurerTitle")}</h2>
      <FeeTreasurer embed />
    </>
  );
}
