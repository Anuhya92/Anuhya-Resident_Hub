import { getLocale, getTranslations } from "next-intl/server";
import { Card, Chip, Empty, PageHead } from "@/components/ui/Card";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { getAdminSections, requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/time";
import type { Profile } from "@/lib/types";
import { setRole, setStatus } from "../actions";

export const metadata = { title: "Residents" };
const SECTION_LIST = ["residents", "laundry", "community", "machines", "messages", "fees", "contacts", "notifications"] as const;

export default async function ResidentsAdmin() {
  const me = await requireAdmin("residents");
  const t = await getTranslations("admin");
  const tr = await getTranslations("roles");
  const locale = await getLocale();
  const canRoles = (await getAdminSections()).includes("system");
  const db = await createClient();
  const [{ data }, { data: perms }] = await Promise.all([
    db.from("profiles").select("*").order("flat_id"),
    db.from("admin_permissions").select("user_id, section"),
  ]);
  const all = (data ?? []) as Profile[];
  const pending = all.filter((p) => p.status === "pending");
  const others = all.filter((p) => p.status !== "pending");
  const action = (p: Profile, status: string, label: string, cls = "btn sm") => (
    <ActionForm action={setStatus} className="inline-form">
      <input type="hidden" name="id" value={p.id} /><input type="hidden" name="status" value={status} />
      <SubmitButton className={cls}>{label}</SubmitButton>
    </ActionForm>
  );
  return (
    <>
      <PageHead title={t("residentsTitle")} sub={t("residentsSub")} />
      <Card icon="user" title={t("waiting")} warn={pending.length > 0}>
        {pending.length === 0 ? <Empty>{t("nobodyWaiting")}</Empty> : (
          <div className="list">
            {pending.map((p) => (
              <div className="li" key={p.id} style={{ flexWrap: "wrap" }}>
                <span className="flat">{p.flat_id ?? "?"}</span>
                <div className="grow"><b>{p.full_name}</b><div className="muted">{p.email} · {formatDateTime(p.created_at, locale)}</div></div>
                {action(p, "active", t("approve"))}{action(p, "inactive", t("reject"), "btn d sm")}
              </div>
            ))}
          </div>
        )}
      </Card>
      <Card icon="people" title={t("allResidents")}>
        <div className="list">
          {others.map((p) => {
            const mine = (perms ?? []).filter((x) => x.user_id === p.id).map((x) => x.section as string);
            return (
              <div className="li" key={p.id} style={{ flexWrap: "wrap" }}>
                <span className="flat">{p.flat_id ?? "–"}</span>
                <div className="grow"><b>{p.full_name}</b><div className="muted">{p.email} · {tr(p.role)}</div></div>
                <Chip kind={p.status === "active" ? "good" : "taken"}>{t(`status.${p.status}`)}</Chip>
                {p.id !== me.id && (p.status === "active" ? action(p, "inactive", t("deactivate"), "btn d sm") : action(p, "active", t("reactivate")))}
                {canRoles && p.status === "active" && p.id !== me.id && (
                  <details style={{ width: "100%" }}>
                    <summary className="link">{t("roleAccess")}</summary>
                    <ActionForm action={setRole}>
                      <input type="hidden" name="id" value={p.id} />
                      <label className="f">{t("role")}
                        <select className="t" name="role" defaultValue={p.role}>
                          {(["resident", "board", "treasurer", "admin"] as const).map((r) => <option key={r} value={r}>{tr(r)}</option>)}
                        </select>
                      </label>
                      <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
                        <legend className="muted">{t("sectionsLegend")}</legend>
                        <div className="wrap-row">
                          {SECTION_LIST.map((s) => (
                            <label className="check" key={s}><input type="checkbox" name="sections" value={s} defaultChecked={mine.includes(s)} /><span>{t(`nav.${s}`)}</span></label>
                          ))}
                        </div>
                      </fieldset>
                      <SubmitButton className="btn sm">{t("save")}</SubmitButton>
                    </ActionForm>
                  </details>
                )}
              </div>
            );
          })}
        </div>
      </Card>
    </>
  );
}
