import { redirect } from "next/navigation";

/** /home is an alias for the home page, which lives at "/". */
export default function HomeAlias() {
  redirect("/");
}
