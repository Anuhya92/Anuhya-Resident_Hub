import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { PageHead } from "@/components/ui/Card";
import { getAdminSections } from "@/lib/auth";
import { AdminCommunity } from "@/components/parts/AdminCommunity";
import { AdminContacts } from "@/components/parts/AdminContacts";

export const metadata = { title: "Community (admin)" };

/** Admin page that holds several sections. Each part is shown only to admins with that permission. */
export default async function CommunityAdminPage() {
  const sections = await getAdminSections();
  const has = (s: (typeof sections)[number]) => sections.includes(s);
  if (!["community", "contacts"].some((s) => has(s as never))) redirect(sections.length ? "/admin" : "/");
  const t = await getTranslations("admin");
  return (
    <>
      <PageHead title={t("communityTitle")} sub={t("communitySub")} />
      {has("community") && <AdminCommunity embed />}
      {has("contacts") && <h2>{t("contactsTitle")}</h2>}
      {has("contacts") && <AdminContacts embed />}
    </>
  );
}
