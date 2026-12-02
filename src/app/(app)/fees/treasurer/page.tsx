import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Card, PageHead } from "@/components/ui/Card";
import { Icon } from "@/components/Icon";
import { SectionTabs } from "@/components/shell/SectionTabs";
import { requireActive } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getSetting, type FeeSettings } from "@/lib/data";

export const metadata = { title: "Contact the treasurer" };

export default async function TreasurerPage() {
  await requireActive();
  const t = await getTranslations("fees");
  const supabase = await createClient();
  const [settings, { data }] = await Promise.all([
    getSetting<FeeSettings>("fees"),
    supabase.from("board_members").select("name, role_title, phone, email, consent").ilike("role_title", "%kass%").limit(1),
  ]);
  const treasurer = data?.[0] as { name: string; role_title: string; phone: string | null; email: string | null; consent: boolean } | undefined;
  const email = (treasurer?.consent && treasurer.email) || settings?.treasurer_email;
  return (
    <>
      <PageHead title={t("treasurerTitle")} sub={t("treasurerSub")} />
      <SectionTabs />
      <div className="grid2">
        <Card icon="user" title={treasurer?.name ?? t("treasurer")}>
          {treasurer && <div className="muted">{treasurer.role_title}</div>}
          {email && <a className="btn" href={`mailto:${email}?subject=${encodeURIComponent(t("mailSubject"))}`}><Icon name="mail" size={15} /> {email}</a>}
          {treasurer?.consent && treasurer.phone && (
            <a className="link" href={`tel:${treasurer.phone.replace(/[^\d+]/g, "")}`}><Icon name="phone" size={14} /> {treasurer.phone}</a>
          )}
          <Link className="link" href="/messages/new?topic=other">{t("orChat")} →</Link>
        </Card>
        <Card icon="lock" title={t("whenToContact")}>
          <ul className="muted" style={{ margin: 0, paddingLeft: 18 }}>
            <li>{t("contact1")}</li>
            <li>{t("contact2")}</li>
            <li>{t("contact3")}</li>
          </ul>
          <p className="muted" style={{ margin: 0 }}>{t("privacyBody")}</p>
        </Card>
      </div>
    </>
  );
}
