import { notFound, redirect } from "next/navigation";

/** Old link (notifications): direct messages now open inside the chat room. */
export default async function RoomRedirect({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  redirect(`/messages?dm=${id}`);
}
