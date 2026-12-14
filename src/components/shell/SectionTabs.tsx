"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { SECTIONS, sectionForPath } from "@/lib/nav";

/** Pill tabs with the pages of the current section (shown under the page title). */
export function SectionTabs() {
  const path = usePathname();
  const t = useTranslations("nav.pages");
  const s = SECTIONS.find((x) => x.id === sectionForPath(path))!;
  if (s.pages.length < 2) return null;
  return (
    <div className="tabs" role="navigation" aria-label={t("sectionPages")}>
      {s.pages.map(([href, key], i) => {
        const on = path === href || (i > 0 && path.startsWith(href + "/"));
        return (
          <Link key={href} href={href} className={on ? "on" : ""} aria-current={on ? "page" : undefined}>
            {t(key)}
          </Link>
        );
      })}
    </div>
  );
}
