import { describe, expect, it } from "vitest";
import {
  computeElapsedSeconds,
  computeRestRemainingSeconds,
  resolveRestoredRestState,
} from "./workout-timer";

describe("workout-timer", () => {
  it("computes wall-clock elapsed seconds accurately across long lock periods", () => {
    const start = 1_700_000_000_000;
    expect(computeElapsedSeconds(start, start + 65_400)).toBe(65);
    // 45 minutes locked
    expect(computeElapsedSeconds(start, start + 45 * 60 * 1000)).toBe(2700);
    // Clock skew protection (now < start)
    expect(computeElapsedSeconds(start, start - 5000)).toBe(0);
  });

  it("computes remaining rest seconds accurately with wall-clock target", () => {
    const now = 1_700_000_000_000;
    expect(computeRestRemainingSeconds(now + 90_000, now)).toBe(90);
    expect(computeRestRemainingSeconds(now + 1_200, now)).toBe(2);
    expect(computeRestRemainingSeconds(now - 10_000, now)).toBe(0);
    expect(computeRestRemainingSeconds(null, now)).toBe(0);
  });

  it("restores an active rest timer with exact remaining seconds after OS reload", () => {
    const now = 1_700_000_060_000;
    const restored = resolveRestoredRestState(
      {
        targetTimestamp: now + 35_000,
        totalSeconds: 90,
        pausedRemaining: null,
        minimized: true,
      },
      now,
    );
    expect(restored.isResting).toBe(true);
    expect(restored.isPaused).toBe(false);
    expect(restored.isRestMinimized).toBe(true);
    expect(restored.restTime).toBe(35);
    expect(restored.expiredWhileAway).toBe(false);
  });

  it("marks rest as expiredWhileAway when target elapsed while phone was locked", () => {
    const now = 1_700_000_200_000;
    const restored = resolveRestoredRestState(
      {
        targetTimestamp: now - 15_000,
        totalSeconds: 90,
        pausedRemaining: null,
        minimized: false,
      },
      now,
    );
    expect(restored.isResting).toBe(false);
    expect(restored.restTime).toBe(0);
    expect(restored.expiredWhileAway).toBe(true);
  });

  it("restores a paused rest timer without losing remaining time", () => {
    const now = 1_700_000_500_000;
    const restored = resolveRestoredRestState(
      {
        targetTimestamp: null,
        totalSeconds: 120,
        pausedRemaining: 47,
        minimized: false,
      },
      now,
    );
    expect(restored.isResting).toBe(true);
    expect(restored.isPaused).toBe(true);
    expect(restored.restTime).toBe(47);
    expect(restored.pausedRemaining).toBe(47);
  });
});
