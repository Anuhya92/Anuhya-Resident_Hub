export const TOPICS = ["water_leak", "noise", "parking", "lost_found", "laundry", "other"] as const;
export type Topic = (typeof TOPICS)[number];
