"use client";
import { useTransition } from "react";
import { setLocale } from "@/app/actions/locale";

export function LanguageButtons({ current }: { current: "sv" | "en" }) {
  const [pending, start] = useTransition();
  const names = { sv: "Svenska", en: "English" } as const;
  return (
    <div className="wrap-row">
      {(["sv", "en"] as const).map((l) => (
        <button key={l} type="button" disabled={pending} className={`btn${current === l ? "" : " s"}`} aria-pressed={current === l} onClick={() => start(() => setLocale(l))}>
          {names[l]}
        </button>
      ))}
    </div>
  );
}
