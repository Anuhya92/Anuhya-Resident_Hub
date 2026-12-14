import { getTranslations } from "next-intl/server";
import { Card, PageHead } from "@/components/ui/Card";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { addBoardMember, addContact } from "@/app/(admin)/admin/actions";
import { DeleteButton } from "@/app/(admin)/admin/Delete";

export async function AdminContacts({ embed = false }: { embed?: boolean }) {
  await requireAdmin("contacts");
  const t = await getTranslations("admin");
  const db = await createClient();
  const [{ data: board }, { data: contacts }] = await Promise.all([
    db.from("board_members").select("*").order("sort"),
    db.from("contacts").select("*").order("kind").order("sort"),
  ]);
  return (
    <>
      {!embed && <PageHead title={t("contactsTitle")} sub={t("contactsSub")} />}
      <div className="grid2">
        <Card icon="user" title={t("boardMembers")}>
          <div className="list">{(board ?? []).map((b: { id: string; name: string; role_title: string; consent: boolean }) => (
            <div className="li" key={b.id}><div className="grow"><b>{b.name}</b><div className="muted">{b.role_title} · {b.consent ? t("consentYes") : t("consentNo")}</div></div><DeleteButton table="board_members" id={b.id} /></div>
          ))}</div>
          <ActionForm action={addBoardMember} resetOnSuccess>
            <b>{t("addBoardMember")}</b>
            <label className="f">{t("name")}<input className="t" name="name" required /></label>
            <label className="f">{t("roleTitle")}<input className="t" name="role_title" required placeholder="Ordförande" /></label>
            <label className="f">{t("flat")}<input className="t" name="flat_id" inputMode="numeric" /></label>
            <label className="check"><input type="checkbox" name="consent" /><span>{t("consentLabel")}</span></label>
            <label className="f">{t("phone")}<input className="t" name="phone" /></label>
            <label className="f">Email<input className="t" type="email" name="email" /></label>
            <SubmitButton className="btn">{t("add")}</SubmitButton>
          </ActionForm>
        </Card>
        <Card icon="phone" title={t("otherContacts")}>
          <div className="list">{(contacts ?? []).map((c: { id: string; name: string; kind: string; phone: string | null }) => (
            <div className="li" key={c.id}><div className="grow"><b>{c.name}</b><div className="muted">{c.kind} · {c.phone ?? ""}</div></div><DeleteButton table="contacts" id={c.id} /></div>
          ))}</div>
          <ActionForm action={addContact} resetOnSuccess>
            <b>{t("addContact")}</b>
            <label className="f">{t("name")}<input className="t" name="name" required /></label>
            <label className="f">{t("type")}<select className="t" name="kind"><option value="other">{t("kindOther")}</option><option value="emergency">{t("kindEmergency")}</option></select></label>
            <label className="f">{t("description")}<input className="t" name="description" /></label>
            <label className="f">{t("phone")}<input className="t" name="phone" /></label>
            <label className="f">Email<input className="t" type="email" name="email" /></label>
            <label className="f">URL<input className="t" type="url" name="url" /></label>
            <SubmitButton className="btn">{t("add")}</SubmitButton>
          </ActionForm>
        </Card>
      </div>
    </>
  );
}
