import { getTranslations } from "next-intl/server";
import { PageHead } from "@/components/ui/Card";
import { SectionTabs } from "@/components/shell/SectionTabs";
import { requireActive } from "@/lib/auth";
import { PeopleEmergency } from "@/components/parts/PeopleEmergency";
import { PeopleBoard } from "@/components/parts/PeopleBoard";
import { PeopleContacts } from "@/components/parts/PeopleContacts";

export const metadata = { title: "Contacts" };

/** Urgent numbers, the board and service providers on one page. */
export default async function ContactsPage() {
  await requireActive();
  const t = await getTranslations("people");
  return (
    <>
      <PageHead title={t("pageTitle")} sub={t("pageSub")} />
      <SectionTabs />
      <h2>{t("emergencyTitle")}</h2>
      <PeopleEmergency embed />
      <h2>{t("boardTitle")}</h2>
      <PeopleBoard embed />
      <h2>{t("contactsTitle")}</h2>
      <PeopleContacts embed />
    </>
  );
}
