import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { PageHead } from "@/components/ui/Card";
import { getAdminSections } from "@/lib/auth";
import { AdminFees } from "@/components/parts/AdminFees";
import { AdminNotifications } from "@/components/parts/AdminNotifications";
import { AdminSystem } from "@/components/parts/AdminSystem";

export const metadata = { title: "Settings (admin)" };

/** Admin page that holds several sections. Each part is shown only to admins with that permission. */
export default async function SettingsAdminPage() {
  const sections = await getAdminSections();
  const has = (s: (typeof sections)[number]) => sections.includes(s);
  if (!["fees", "notifications", "system"].some((s) => has(s as never))) redirect(sections.length ? "/admin" : "/");
  const t = await getTranslations("admin");
  return (
    <>
      <PageHead title={t("settingsTitle")} sub={t("settingsSub")} />
      {has("fees") && <AdminFees embed />}
      {has("notifications") && <h2>{t("notificationsTitle")}</h2>}
      {has("notifications") && <AdminNotifications embed />}
      {has("system") && <h2>{t("systemTitle")}</h2>}
      {has("system") && <AdminSystem embed />}
    </>
  );
}
