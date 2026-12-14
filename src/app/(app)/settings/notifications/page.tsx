import { redirect } from "next/navigation";

/** Old address: this page is now part of a merged page. */
export default function NotificationsRedirect() {
  redirect("/settings");
}
