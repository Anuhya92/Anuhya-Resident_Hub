import { redirect } from "next/navigation";

/** Old address: merged into another admin page. */
export default function SystemRedirect() {
  redirect("/admin/settings");
}
