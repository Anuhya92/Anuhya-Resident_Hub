import { getTranslations } from "next-intl/server";
import { PageHead } from "@/components/ui/Card";
import { SectionTabs } from "@/components/shell/SectionTabs";
import { requireActive } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ContactList, type Contact } from "../ContactList";

export const metadata = { title: "Other contacts" };

export default async function ContactsPage() {
  await requireActive();
  const t = await getTranslations("people");
  const supabase = await createClient();
  const { data } = await supabase.from("contacts").select("*").eq("kind", "other").order("sort");
  return (
    <>
      <PageHead title={t("contactsTitle")} sub={t("contactsSub")} />
      <SectionTabs />
      <ContactList contacts={(data ?? []) as Contact[]} empty={t("noContacts")} />
    </>
  );
}
