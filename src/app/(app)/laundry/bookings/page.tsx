import { getTranslations } from "next-intl/server";
import { PageHead } from "@/components/ui/Card";
import { SectionTabs } from "@/components/shell/SectionTabs";
import { requireActive } from "@/lib/auth";
import { getLaundryRules } from "@/lib/data";
import { LaundryMyBookings } from "@/components/parts/LaundryMyBookings";
import { LaundryCheckIn } from "@/components/parts/LaundryCheckIn";

export const metadata = { title: "My bookings" };

/** My bookings and check-in on one page. */
export default async function BookingsPage() {
  await requireActive();
  const t = await getTranslations("laundry");
  const rules = await getLaundryRules();
  return (
    <>
      <PageHead title={t("myBookingsTitle")} sub={t("myBookingsSub", { hours: rules.cancel_hours })} />
      <SectionTabs />
      <LaundryMyBookings embed />
      <h2>{t("checkInTitle")}</h2>
      <LaundryCheckIn embed />
    </>
  );
}
