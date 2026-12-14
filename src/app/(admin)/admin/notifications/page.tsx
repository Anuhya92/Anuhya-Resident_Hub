import { redirect } from "next/navigation";

/** Old address: merged into another admin page. */
export default function NotificationsRedirect() {
  redirect("/admin/settings");
}
