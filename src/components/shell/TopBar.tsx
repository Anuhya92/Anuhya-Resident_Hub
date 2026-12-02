"use client";
import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/Icon";
import { setLocale } from "@/app/actions/locale";
import { markAllRead } from "@/app/actions/notifications";
import { createClient } from "@/lib/supabase/client";
import type { Notification } from "@/lib/types";
import { formatDateTime } from "@/lib/time";

interface Props {
  userId: string;
  initials: string;
  name: string;
  subtitle: string;
  notifications: Notification[];
  unread: number;
  isAdmin: boolean;
}

export function TopBar({ userId, initials, name, subtitle, notifications, unread: initialUnread, isAdmin }: Props) {
  const t = useTranslations("top");
  const locale = useLocale();
  const router = useRouter();
  const [open, setOpen] = useState<"bell" | "account" | null>(null);
  const [unread, setUnread] = useState(initialUnread);
  const [, start] = useTransition();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => setUnread(initialUnread), [initialUnread]);

  // Live bell: new notifications arrive through Supabase Realtime.
  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`bell-${userId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` }, () => {
        setUnread((n) => n + 1);
        router.refresh();
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, router]);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(null);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null);
    document.addEventListener("click", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("click", close);
      document.removeEventListener("keydown", esc);
    };
  }, []);

  const toggleBell = () => {
    const next = open === "bell" ? null : "bell";
    setOpen(next);
    if (next && unread > 0) {
      setUnread(0);
      start(() => markAllRead());
    }
  };

  return (
    <div className="top" ref={ref}>
      <span className="mobile-logo">
        <Icon name="building" />
        Resident Hub
      </span>
      <form className="search" action="/search" role="search">
        <Icon name="search" size={16} />
        <input name="q" type="search" placeholder={t("search")} aria-label={t("search")} />
      </form>
      <div className="lang" role="group" aria-label={t("language")}>
        {(["sv", "en"] as const).map((l) => (
          <button key={l} type="button" className={locale === l ? "on" : ""} aria-pressed={locale === l} onClick={() => start(() => setLocale(l))}>
            {l.toUpperCase()}
          </button>
        ))}
      </div>
      <div className="rel">
        <button className="iconbtn" type="button" onClick={toggleBell} aria-expanded={open === "bell"} aria-label={t("notificationsUnread", { count: unread })}>
          <Icon name="bell" size={21} />
          {unread > 0 && <span className="badge">{unread > 9 ? "9+" : unread}</span>}
        </button>
        {open === "bell" && (
          <div className="pop" role="dialog" aria-label={t("notifications")}>
            <h4>{t("notifications")}</h4>
            {notifications.length === 0 && <p className="muted" style={{ padding: "6px 10px" }}>{t("noNotifications")}</p>}
            {notifications.map((n) => (
              <Link key={n.id} href={n.url} className="item" onClick={() => setOpen(null)}>
                <b>{locale === "sv" ? n.title_sv : n.title_en}</b>
                <small>
                  {(locale === "sv" ? n.body_sv : n.body_en) || ""} · {formatDateTime(n.created_at, locale)}
                </small>
              </Link>
            ))}
            <Link href="/settings/notifications" className="item" onClick={() => setOpen(null)}>
              <small>{t("notificationSettings")} →</small>
            </Link>
          </div>
        )}
      </div>
      <div className="rel">
        <button className="av" type="button" onClick={() => setOpen(open === "account" ? null : "account")} aria-expanded={open === "account"} aria-label={t("accountMenu")}>
          {initials}
        </button>
        {open === "account" && (
          <div className="pop" role="dialog" aria-label={t("accountMenu")}>
            <div style={{ padding: "8px 10px" }}>
              <b>{name}</b>
              <div className="muted">{subtitle}</div>
            </div>
            <Link href="/settings/account" className="item" onClick={() => setOpen(null)}>{t("account")}</Link>
            {isAdmin && <Link href="/admin" className="item" onClick={() => setOpen(null)}>{t("adminArea")}</Link>}
            <form action="/auth/signout" method="post">
              <button className="item" type="submit">{t("signOut")}</button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
