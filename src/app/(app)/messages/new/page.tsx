import { redirect } from "next/navigation";

/** Old link: a new direct message is now started inside the chat room. */
export default async function NewRedirect({ searchParams }: { searchParams: Promise<{ flat?: string; topic?: string }> }) {
  const { flat, topic } = await searchParams;
  const q = new URLSearchParams({ new: "1" });
  if (flat && /^\d{3}$/.test(flat)) q.set("flat", flat);
  if (topic && /^[a-z_]+$/.test(topic)) q.set("topic", topic);
  redirect(`/messages?${q}`);
}
