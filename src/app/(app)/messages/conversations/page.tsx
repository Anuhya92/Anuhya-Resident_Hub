import { redirect } from "next/navigation";

/** Old link: direct messages are listed in the chat room. */
export default function ConversationsRedirect() {
  redirect("/messages");
}
