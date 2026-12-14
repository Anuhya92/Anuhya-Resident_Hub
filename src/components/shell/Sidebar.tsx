"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { Icon } from "@/components/Icon";
import { ADMIN_NAV, SECTIONS, sectionForPath } from "@/lib/nav";
import type { AdminSection } from "@/lib/types";

interface Props {
  mode: "resident" | "admin";
  buildingName: string;
  adminSections: AdminSection[];
  userLine: string;
}

export function Sidebar({ mode, buildingName, adminSections, userLine }: Props) {
  const path = usePathname();
  const t = useTranslations("nav");
  const ta = useTranslations("admin.nav");

  if (mode === "admin") {
    return (
      <aside className="side" aria-label={t("adminMenu")}>
        <Logo />
        <div className="brf">{buildingName}</div>
        <span className="mode">{t("adminArea")}</span>
        <nav className="nav">
          {ADMIN_NAV.filter((a) => a.sections.some((x) => adminSections.includes(x))).map((a) => {
            const on = a.href === "/admin" ? path === "/admin" : path.startsWith(a.href);
            return (
              <Link key={a.href} href={a.href} className={on ? "on" : ""} aria-current={on ? "page" : undefined}>
                <Icon name={a.icon} />
                {ta(a.id)}
              </Link>
            );
          })}
        </nav>
        <div className="side-foot">
          <Link href="/">
            <Icon name="back" size={16} />
            {t("backToResident")}
          </Link>
          <span>{userLine}</span>
        </div>
      </aside>
    );
  }

  const current = sectionForPath(path);
  return (
    <aside className="side" aria-label={t("mainMenu")}>
      <Logo />
      <div className="brf">{buildingName}</div>
      <nav className="nav">
        {SECTIONS.map((s) => {
          const open = current === s.id;
          return (
            <div key={s.id}>
              <Link href={s.pages[0][0]} className={open ? "on" : ""} aria-expanded={open}>
                <Icon name={s.icon} />
                {t(`sections.${s.id}`)}
                {s.pages.length > 1 && <span className="chev" aria-hidden>{open ? "▾" : "▸"}</span>}
              </Link>
              {open && s.pages.length > 1 && (
                <div className="sub">
                  {s.pages.map(([href, key]) => {
                    const on = path === href || (href !== "/" && href !== s.pages[0][0] && path.startsWith(href + "/"));
                    return (
                      <Link key={href} href={href} className={on ? "on" : ""} aria-current={on ? "page" : undefined}>
                        {t(`pages.${key}`)}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>
      <div className="side-foot">
        {adminSections.length > 0 && (
          <Link href="/admin">
            <Icon name="shield" size={16} />
            {t("openAdmin")}
          </Link>
        )}
        <span>{userLine}</span>
      </div>
    </aside>
  );
}

export function Logo() {
  return (
    <div className="logo">
      <Icon name="building" size={28} />
      <span>
        Resident
        <br />
        Hub
      </span>
    </div>
  );
}
