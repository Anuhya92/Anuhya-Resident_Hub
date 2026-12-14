import { redirect } from "next/navigation";

/** Old address: merged into another admin page. */
export default function FeesRedirect() {
  redirect("/admin/settings");
}
