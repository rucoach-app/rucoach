import { describe, expect, it } from "vitest";
import {
  buildClientReminderCopy,
  buildCoachReminderCopy,
  computeDaysUntilMembershipEnd,
  matchReminderMilestone,
} from "./membership-reminders";

const TZ = "America/Mexico_City";

describe("membership-reminders", () => {
  it("computes exact calendar days remaining in gym timezone", () => {
    const now = new Date("2026-12-27T15:00:00Z"); // 2026-12-27 09:00 CDMX
    expect(computeDaysUntilMembershipEnd("2027-01-03", TZ, now)).toBe(7);
    expect(computeDaysUntilMembershipEnd("2026-12-30", TZ, now)).toBe(3);
    expect(computeDaysUntilMembershipEnd("2026-12-28", TZ, now)).toBe(1);
    expect(computeDaysUntilMembershipEnd("2026-12-27", TZ, now)).toBe(0);
    expect(computeDaysUntilMembershipEnd("2026-12-26", TZ, now)).toBe(-1);
  });

  it("handles late-night CDMX timestamps without drifting to next UTC day", () => {
    // 2026-12-27 22:30 CDMX = 2026-12-28 04:30 UTC
    const lateNightCdmx = new Date("2026-12-28T04:30:00Z");
    expect(computeDaysUntilMembershipEnd("2026-12-28", TZ, lateNightCdmx)).toBe(1);
  });

  it("matches only 7, 3, and 1 day milestones", () => {
    expect(matchReminderMilestone(7)).toBe(7);
    expect(matchReminderMilestone(3)).toBe(3);
    expect(matchReminderMilestone(1)).toBe(1);
    expect(matchReminderMilestone(6)).toBeNull();
    expect(matchReminderMilestone(2)).toBeNull();
    expect(matchReminderMilestone(0)).toBeNull();
    expect(matchReminderMilestone(-1)).toBeNull();
    expect(matchReminderMilestone(null)).toBeNull();
  });

  it("builds client copy and single/multi coach copy accurately", () => {
    const clientCopy = buildClientReminderCopy({
      daysBefore: 1,
      clientName: "Lizbeth de la Cruz",
      membershipEnd: "2026-12-28",
      gymName: "RU Coaching",
    });
    expect(clientCopy.pushTitle).toContain("mañana");
    expect(clientCopy.chatMessage).toContain("Lizbeth");

    const singleCoach = buildCoachReminderCopy({
      daysBefore: 3,
      clients: [{ id: "c1", fullName: "Lizbeth de la Cruz" }],
    });
    expect(singleCoach.url).toBe("/admin/payments/new?clientId=c1");

    const multiCoach = buildCoachReminderCopy({
      daysBefore: 7,
      clients: [
        { id: "c1", fullName: "Lizbeth Cruz" },
        { id: "c2", fullName: "Karla Lorena" },
      ],
    });
    expect(multiCoach.url).toBe("/admin/payments");
    expect(multiCoach.title).toContain("2 membresías");
  });
});
