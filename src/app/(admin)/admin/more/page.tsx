import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Icon } from "@/components/Icon";
import { PageHead } from "@/components/ui/Card";
import { getAdminSections, requireAdmin } from "@/lib/auth";
import { ADMIN_NAV } from "@/lib/nav";

export default async function AdminMore() {
  await requireAdmin("dashboard");
  const t = await getTranslations("admin");
  const sections = await getAdminSections();
  return (
    <>
      <PageHead title={t("allSections")} />
      <div className="grid">
        {ADMIN_NAV.filter((a) => a.sections.some((x) => sections.includes(x))).map((a) => (
          <Link key={a.href} href={a.href} className="card" style={{ textDecoration: "none", color: "inherit", flexDirection: "row", alignItems: "center" }}>
            <span className="ch"><span className="ic"><Icon name={a.icon} size={17} /></span></span><b>{t(`nav.${a.id}`)}</b>
          </Link>
        ))}
      </div>
    </>
  );
}
