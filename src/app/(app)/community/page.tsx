import { getTranslations } from "next-intl/server";
import { PageHead } from "@/components/ui/Card";
import { SectionTabs } from "@/components/shell/SectionTabs";
import { requireActive } from "@/lib/auth";
import { CommunityNotices } from "@/components/parts/CommunityNotices";
import { CommunityMeetings } from "@/components/parts/CommunityMeetings";
import { CommunityMinutes } from "@/components/parts/CommunityMinutes";

export const metadata = { title: "Community" };

/** Notices, meetings and minutes on one page. */
export default async function CommunityPage({ searchParams }: { searchParams: Promise<{ cat?: string }> }) {
  await requireActive();
  const t = await getTranslations("community");
  const { cat } = await searchParams;
  return (
    <>
      <PageHead title={t("pageTitle")} sub={t("pageSub")} />
      <SectionTabs />
      <CommunityNotices embed cat={cat} />
      <h2>{t("meetingsTitle")}</h2>
      <CommunityMeetings embed />
      <h2>{t("minutesTitle")}</h2>
      <CommunityMinutes embed />
    </>
  );
}
