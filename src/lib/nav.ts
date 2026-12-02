import type { AdminSection } from "@/lib/types";

/** Resident navigation: 8 sections, each with its pages. Labels are keys under "nav". */
export const SECTIONS = [
  { id: "home", icon: "home", pages: [["/", "dashboard"], ["/home/announcements", "announcements"], ["/home/upcoming", "upcoming"], ["/home/shortcuts", "shortcuts"]] },
  { id: "laundry", icon: "laundry", pages: [["/laundry", "laundryOverview"], ["/laundry/book", "book"], ["/laundry/bookings", "myBookings"], ["/laundry/check-in", "checkIn"], ["/laundry/machines", "machineStatus"], ["/laundry/report", "reportMachine"]] },
  { id: "community", icon: "community", pages: [["/community", "notices"], ["/community/meetings", "meetings"], ["/community/minutes", "minutes"]] },
  { id: "messages", icon: "messages", pages: [["/messages", "flatChat"], ["/messages/conversations", "myConversations"]] },
  { id: "people", icon: "people", pages: [["/people", "directory"], ["/people/board", "board"], ["/people/contacts", "otherContacts"], ["/people/emergency", "emergency"]] },
  { id: "fees", icon: "fees", pages: [["/fees", "monthlyFee"], ["/fees/payment", "paymentInstructions"], ["/fees/history", "feeHistory"], ["/fees/treasurer", "contactTreasurer"]] },
  { id: "information", icon: "information", pages: [["/information", "rules"], ["/information/building", "building"], ["/information/app", "appQr"]] },
  { id: "settings", icon: "settings", pages: [["/settings", "language"], ["/settings/notifications", "notifications"], ["/settings/account", "account"]] },
] as const;

export type SectionId = (typeof SECTIONS)[number]["id"];

export function sectionForPath(path: string): SectionId {
  if (path === "/" || path.startsWith("/home")) return "home";
  const s = SECTIONS.find((x) => x.id !== "home" && x.pages.some(([href]) => path === href || path.startsWith(href + "/")));
  return s?.id ?? "home";
}

/** Admin navigation: 10 sections. */
export const ADMIN_NAV: { section: AdminSection; href: string; icon: string }[] = [
  { section: "dashboard", href: "/admin", icon: "dashboard" },
  { section: "residents", href: "/admin/residents", icon: "people" },
  { section: "laundry", href: "/admin/laundry", icon: "laundry" },
  { section: "community", href: "/admin/community", icon: "megaphone" },
  { section: "machines", href: "/admin/machines", icon: "wrench" },
  { section: "messages", href: "/admin/messages", icon: "messages" },
  { section: "fees", href: "/admin/fees", icon: "fees" },
  { section: "contacts", href: "/admin/contacts", icon: "book" },
  { section: "notifications", href: "/admin/notifications", icon: "bell" },
  { section: "system", href: "/admin/system", icon: "shield" },
];
