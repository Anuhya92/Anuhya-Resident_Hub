import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Icon } from "@/components/Icon";
import { PageHead } from "@/components/ui/Card";
import { getAdminSections, requireActive } from "@/lib/auth";
import { SECTIONS } from "@/lib/nav";

export const metadata = { title: "More" };

/** Phone: the sections that do not fit in the bottom bar. */
export default async function MorePage() {
  await requireActive();
  const t = await getTranslations("nav");
  const admin = await getAdminSections();
  const rest = SECTIONS.filter((s) => !["home", "laundry", "community", "messages"].includes(s.id));
  return (
    <>
      <PageHead title={t("more")} />
      <div className="grid">
        {rest.map((s) => (
          <Link key={s.id} href={s.pages[0][0]} className="card" style={{ textDecoration: "none", color: "inherit", flexDirection: "row", alignItems: "center" }}>
            <span className="ch"><span className="ic"><Icon name={s.icon} size={17} /></span></span>
            <b>{t(`sections.${s.id}`)}</b>
          </Link>
        ))}
        {admin.length > 0 && (
          <Link href="/admin" className="card" style={{ textDecoration: "none", color: "inherit", flexDirection: "row", alignItems: "center" }}>
            <span className="ch"><span className="ic"><Icon name="shield" size={17} /></span></span>
            <b>{t("openAdmin")}</b>
          </Link>
        )}
      </div>
    </>
  );
}
