import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Icon } from "@/components/Icon";
import { PageHead } from "@/components/ui/Card";
import { SectionTabs } from "@/components/shell/SectionTabs";
import { requireActive } from "@/lib/auth";

export const metadata = { title: "Shortcuts" };

const LINKS = [
  ["/laundry/book", "laundry", "bookSlot"],
  ["/laundry/check-in", "qr", "checkIn"],
  ["/laundry/report", "warning", "reportMachine"],
  ["/messages/new", "messages", "newChat"],
  ["/community/meetings", "community", "meetings"],
  ["/people/emergency", "phone", "emergency"],
  ["/fees/payment", "fees", "paymentInstructions"],
  ["/information", "information", "rules"],
  ["/settings/notifications", "bell", "notifications"],
] as const;

export default async function ShortcutsPage() {
  await requireActive();
  const t = await getTranslations("home");
  return (
    <>
      <PageHead title={t("shortcutsTitle")} sub={t("shortcutsSub")} />
      <SectionTabs />
      <div className="grid">
        {LINKS.map(([href, icon, key]) => (
          <Link key={href} href={href} className="card" style={{ textDecoration: "none", color: "inherit", flexDirection: "row", alignItems: "center" }}>
            <span className="ch"><span className="ic"><Icon name={icon} size={17} /></span></span>
            <b>{t(key)}</b>
          </Link>
        ))}
      </div>
    </>
  );
}
