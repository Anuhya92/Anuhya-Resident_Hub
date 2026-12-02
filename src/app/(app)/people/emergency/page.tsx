import { getTranslations } from "next-intl/server";
import { PageHead } from "@/components/ui/Card";
import { SectionTabs } from "@/components/shell/SectionTabs";
import { requireActive } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ContactList, type Contact } from "../ContactList";

export const metadata = { title: "Emergency contacts" };

export default async function EmergencyPage() {
  await requireActive();
  const t = await getTranslations("people");
  const supabase = await createClient();
  const { data } = await supabase.from("contacts").select("*").eq("kind", "emergency").order("sort");
  return (
    <>
      <PageHead title={t("emergencyTitle")} sub={t("emergencySub")} />
      <SectionTabs />
      <div className="msg-err" role="note">{t("emergencyBanner")}</div>
      <ContactList contacts={(data ?? []) as Contact[]} empty={t("noContacts")} emergency />
    </>
  );
}
