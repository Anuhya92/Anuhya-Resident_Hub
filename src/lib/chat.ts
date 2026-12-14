export const TOPICS = ["water_leak", "noise", "parking", "lost_found", "laundry", "other"] as const;
export type Topic = (typeof TOPICS)[number];

/** Public chat channels, in the order shown in the channel list. The slug is stored in chat_rooms.channel. */
export const CHANNELS = ["general", "water-leaks", "noise", "parking", "lost-and-found"] as const;
export type Channel = (typeof CHANNELS)[number];
