import { describe, expect, it } from "vitest";
import { addDays, canCancel, countInWeek, reminderAt, stockholmInstant, todayStockholm, weekStart } from "@/lib/time";

describe("Stockholm time", () => {
  it("uses Stockholm's date, not UTC, just after midnight", () => {
    // 23:30 UTC on 3 Dec is 00:30 on 4 Dec in Stockholm (winter, UTC+1)
    expect(todayStockholm(new Date("2026-12-03T23:30:00Z"))).toBe("2026-12-04");
  });

  it("handles winter time (UTC+1)", () => {
    expect(stockholmInstant("2026-12-03", "12:00").toISOString()).toBe("2026-12-03T11:00:00.000Z");
  });

  it("handles summer time (UTC+2)", () => {
    expect(stockholmInstant("2026-07-01", "08:00").toISOString()).toBe("2026-07-01T06:00:00.000Z");
  });

  it("handles the day summer time starts (29 March 2026)", () => {
    expect(stockholmInstant("2026-03-29", "08:00").toISOString()).toBe("2026-03-29T06:00:00.000Z");
    expect(stockholmInstant("2026-03-28", "08:00").toISOString()).toBe("2026-03-28T07:00:00.000Z");
  });

  it("adds days across months and years", () => {
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
  });
});

describe("weekly limit", () => {
  it("weeks start on Monday", () => {
    expect(weekStart("2026-12-03")).toBe("2026-11-30"); // Thursday → Monday
    expect(weekStart("2026-12-06")).toBe("2026-11-30"); // Sunday → same week
    expect(weekStart("2026-12-07")).toBe("2026-12-07");
  });

  it("counts bookings in the same week only", () => {
    const dates = ["2026-11-30", "2026-12-02", "2026-12-06", "2026-12-07"];
    expect(countInWeek(dates, "2026-12-03")).toBe(3);
    expect(countInWeek(dates, "2026-12-08")).toBe(1);
  });
});

describe("cancellation cutoff", () => {
  it("allows cancelling more than 2 hours before the start", () => {
    expect(canCancel("2026-12-03", "12:00", 2, new Date("2026-12-03T08:59:00Z"))).toBe(true); // 09:59 local
  });
  it("blocks cancelling less than 2 hours before the start", () => {
    expect(canCancel("2026-12-03", "12:00", 2, new Date("2026-12-03T09:01:00Z"))).toBe(false); // 10:01 local
  });
});

describe("reminder timing", () => {
  it("sends the reminder 30 minutes before the start", () => {
    expect(reminderAt("2026-12-03", "12:00", 30).toISOString()).toBe("2026-12-03T10:30:00.000Z");
  });
});
