import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { PageHead } from "@/components/ui/Card";
import { getAdminSections } from "@/lib/auth";
import { AdminLaundry } from "@/components/parts/AdminLaundry";
import { AdminMachines } from "@/components/parts/AdminMachines";

export const metadata = { title: "Laundry (admin)" };

/** Admin page that holds several sections. Each part is shown only to admins with that permission. */
export default async function LaundryAdminPage() {
  const sections = await getAdminSections();
  const has = (s: (typeof sections)[number]) => sections.includes(s);
  if (!["laundry", "machines"].some((s) => has(s as never))) redirect(sections.length ? "/admin" : "/");
  const t = await getTranslations("admin");
  return (
    <>
      <PageHead title={t("laundryTitle")} sub={t("laundrySub")} />
      {has("laundry") && <AdminLaundry embed />}
      {has("machines") && <h2>{t("machinesTitle")}</h2>}
      {has("machines") && <AdminMachines embed />}
    </>
  );
}
