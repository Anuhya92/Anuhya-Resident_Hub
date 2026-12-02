import { Icon } from "@/components/Icon";

export function Card({ icon, title, right, note, warn, children, className = "" }: {
  icon?: string; title?: React.ReactNode; right?: React.ReactNode; note?: boolean; warn?: boolean; children?: React.ReactNode; className?: string;
}) {
  return (
    <section className={`card${note ? " note" : ""} ${className}`}>
      {title && (
        <div className="ch">
          {icon && <span className={`ic${warn ? " warn" : ""}`}><Icon name={icon} size={17} /></span>}
          <h2 style={{ fontSize: "14.5px", whiteSpace: "normal" }}>{title}</h2>
          {right && <span className="r">{right}</span>}
        </div>
      )}
      {children}
    </section>
  );
}

export function PageHead({ title, sub }: { title: string; sub?: string }) {
  return (
    <div>
      <h1>{title}</h1>
      {sub && <p className="sub-h">{sub}</p>}
    </div>
  );
}

export function Chip({ kind, children }: { kind: "free" | "yours" | "taken" | "closed" | "past" | "bad" | "good"; children: React.ReactNode }) {
  return (
    <span className={`chip ${kind === "past" ? "taken" : kind}`}>
      {kind === "yours" && <Icon name="user" size={12} />}
      {children}
    </span>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <div className="empty">{children}</div>;
}
