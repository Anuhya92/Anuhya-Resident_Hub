import { getTranslations } from "next-intl/server";
import { PageHead } from "@/components/ui/Card";
import { SectionTabs } from "@/components/shell/SectionTabs";
import { requireActive } from "@/lib/auth";
import { LaundryMachines } from "@/components/parts/LaundryMachines";
import { LaundryReport } from "@/components/parts/LaundryReport";

export const metadata = { title: "Machines" };

/** Machine status and fault reports on one page. */
export default async function MachinesPage({ searchParams }: { searchParams: Promise<{ machine?: string }> }) {
  await requireActive();
  const t = await getTranslations("laundry");
  const { machine } = await searchParams;
  return (
    <>
      <PageHead title={t("machinesTitle")} sub={t("machinesSub")} />
      <SectionTabs />
      <LaundryMachines embed />
      <h2 id="report">{t("reportTitle")}</h2>
      <LaundryReport embed machine={machine} />
    </>
  );
}
