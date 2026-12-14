import { getTranslations } from "next-intl/server";
import { PageHead } from "@/components/ui/Card";
import { SectionTabs } from "@/components/shell/SectionTabs";
import { requireActive } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ContactList, type Contact } from "@/app/(app)/people/ContactList";

export async function PeopleEmergency({ embed = false }: { embed?: boolean }) {
  await requireActive();
  const t = await getTranslations("people");
  const supabase = await createClient();
  const { data } = await supabase.from("contacts").select("*").eq("kind", "emergency").order("sort");
  return (
    <>
      {!embed && <PageHead title={t("emergencyTitle")} sub={t("emergencySub")} />}
      {!embed && <SectionTabs />}
      <div className="msg-err" role="note">{t("emergencyBanner")}</div>
      <ContactList contacts={(data ?? []) as Contact[]} empty={t("noContacts")} emergency />
    </>
  );
}
