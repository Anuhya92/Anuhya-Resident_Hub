import { Card, Empty } from "@/components/ui/Card";
import { Icon } from "@/components/Icon";

export type Contact = { id: string; name: string; description: string; phone: string | null; email: string | null; url: string | null };

export function ContactList({ contacts, empty, emergency = false }: { contacts: Contact[]; empty: string; emergency?: boolean }) {
  if (contacts.length === 0) return <Empty>{empty}</Empty>;
  return (
    <div className="grid">
      {contacts.map((c) => (
        <Card key={c.id} icon={emergency ? "warning" : "phone"} warn={emergency} title={c.name}>
          {c.description && <div className="muted">{c.description}</div>}
          {c.phone && (
            <a className={emergency ? "btn d" : "link"} href={`tel:${c.phone.replace(/[^\d+]/g, "")}`}>
              <Icon name="phone" size={15} /> {c.phone}
            </a>
          )}
          {c.email && <a className="link" href={`mailto:${c.email}`}><Icon name="mail" size={14} /> {c.email}</a>}
          {c.url && <a className="link" href={c.url} target="_blank" rel="noreferrer">{c.url.replace(/^https?:\/\//, "")} ↗</a>}
        </Card>
      ))}
    </div>
  );
}
