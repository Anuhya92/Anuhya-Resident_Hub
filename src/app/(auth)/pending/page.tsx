import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getProfile } from "@/lib/auth";

export const metadata = { title: "Waiting for approval" };

export default async function PendingPage() {
  const profile = await getProfile();
  if (!profile) redirect("/login");
  if (profile.status === "active") redirect("/");
  const t = await getTranslations("auth");
  const inactive = profile.status === "inactive";
  return (
    <>
      <h1 style={{ fontSize: 24 }}>{inactive ? t("inactiveTitle") : t("pendingTitle")}</h1>
      <p>{inactive ? t("inactiveBody") : t("pendingBody", { name: profile.full_name.split(" ")[0], flat: profile.flat_id ?? "–" })}</p>
      <form action="/auth/signout" method="post">
        <button className="btn s full" type="submit">{t("signOut")}</button>
      </form>
    </>
  );
}
