"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { Icon } from "@/components/Icon";
import { SECTIONS, sectionForPath } from "@/lib/nav";

/** Phone bottom bar: Home, Laundry, Community, Messages, More (or the admin equivalents). */
export function TabBar({ mode }: { mode: "resident" | "admin" }) {
  const path = usePathname();
  const t = useTranslations("nav");
  const ta = useTranslations("admin.nav");
  if (mode === "admin") {
    const items = [
      { href: "/", icon: "back", label: t("resident"), on: false },
      { href: "/admin", icon: "dashboard", label: ta("dashboard"), on: path === "/admin" },
      { href: "/admin/residents", icon: "people", label: ta("residents"), on: path.startsWith("/admin/residents") },
      { href: "/admin/laundry", icon: "laundry", label: ta("laundry"), on: path.startsWith("/admin/laundry") },
      { href: "/admin/more", icon: "more", label: t("more"), on: path.startsWith("/admin/more") },
    ];
    return <Bar items={items} />;
  }
  const sec = sectionForPath(path);
  const main = ["home", "laundry", "community", "messages"] as const;
  const hrefs = { home: "/", laundry: "/laundry/book", community: "/community", messages: "/messages" };
  const items: { href: string; icon: string; label: string; on: boolean }[] = main.map((id) => ({ href: hrefs[id], icon: SECTIONS.find((x) => x.id === id)!.icon, label: id === "messages" ? t("chat") : t(`sections.${id}`), on: sec === id && path !== "/more" }));
  items.push({ href: "/more", icon: "more", label: t("more"), on: path === "/more" || !(main as readonly string[]).includes(sec) });
  return <Bar items={items} />;
}

function Bar({ items }: { items: { href: string; icon: string; label: string; on: boolean }[] }) {
  return (
    <nav className="tabbar" aria-label="Main">
      {items.map((i) => (
        <Link key={i.href} href={i.href} className={i.on ? "on" : ""} aria-current={i.on ? "page" : undefined}>
          <Icon name={i.icon} size={20} />
          {i.label}
        </Link>
      ))}
    </nav>
  );
}
