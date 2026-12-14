import { getLocale, getTranslations } from "next-intl/server";
import { Card, PageHead } from "@/components/ui/Card";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/time";
import type { InfoPage } from "@/lib/types";
import { saveInfoPage } from "@/app/(admin)/admin/actions";

export async function AdminSystem({ embed = false }: { embed?: boolean }) {
  await requireAdmin("system");
  const t = await getTranslations("admin");
  const locale = await getLocale();
  const db = await createClient();
  const [{ data: pages }, { data: log }, { data: job }] = await Promise.all([
    db.from("info_pages").select("*").order("sort"),
    db.from("audit_log").select("*, profiles(full_name)").order("created_at", { ascending: false }).limit(40),
    db.from("app_settings").select("value, updated_at").eq("key", "last_job_run").maybeSingle(),
  ]);
  return (
    <>
      {!embed && <PageHead title={t("systemTitle")} sub={t("systemSub")} />}
      <div className="grid2">
        <Card icon="shield" title={t("scheduledJob")}>
          <div className="muted">{job ? t("lastRun", { when: formatDateTime(job.updated_at, locale) }) : t("neverRun")}</div>
          <p className="muted" style={{ margin: 0 }}>{t("jobNote")}</p>
        </Card>
        <Card icon="log" title={t("auditLog")}>
          <div className="list">{(log ?? []).map((l: { id: number; action: string; created_at: string; details: { label?: string }; profiles: { full_name: string } | null }) => (
            <div className="li" key={l.id}><div className="grow"><b>{l.action}</b> {l.details?.label ? `· ${l.details.label}` : ""}<div className="muted">{l.profiles?.full_name ?? "–"} · {formatDateTime(l.created_at, locale)}</div></div></div>
          ))}</div>
        </Card>
        {((pages ?? []) as InfoPage[]).map((p) => (
          <Card key={p.slug} icon="book" title={p.title_en} className="span-2">
            <details>
              <summary className="link">{t("edit")}</summary>
              <ActionForm action={saveInfoPage}>
                <input type="hidden" name="slug" value={p.slug} />
                <label className="f">{t("titleEn")}<input className="t" name="title_en" defaultValue={p.title_en} required /></label>
                <label className="f">{t("titleSv")}<input className="t" name="title_sv" defaultValue={p.title_sv} required /></label>
                <label className="f">{t("bodyEn")}<textarea className="t" name="body_en" rows={6} defaultValue={p.body_en} /></label>
                <label className="f">{t("bodySv")}<textarea className="t" name="body_sv" rows={6} defaultValue={p.body_sv} /></label>
                <SubmitButton className="btn">{t("save")}</SubmitButton>
              </ActionForm>
            </details>
          </Card>
        ))}
      </div>
    </>
  );
}
