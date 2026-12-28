import { describe, expect, it } from "vitest";
import {
  computeNextOfflineDayId,
  generateClientSessionId,
  isOfflineOrNetworkError,
  resolveOfflineRoutineDay,
  type OfflineRoutineSnapshot,
} from "./offline-workout-types";

describe("offline-workout-types", () => {
  it("generates valid UUID v4 client session IDs", () => {
    const id1 = generateClientSessionId();
    const id2 = generateClientSessionId();
    const uuidRegex =
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    expect(uuidRegex.test(id1)).toBe(true);
    expect(uuidRegex.test(id2)).toBe(true);
    expect(id1).not.toBe(id2);
  });

  it("detects network and offline errors accurately", () => {
    expect(isOfflineOrNetworkError(new TypeError("Failed to fetch"))).toBe(true);
    expect(isOfflineOrNetworkError(new Error("NetworkError when attempting to fetch"))).toBe(true);
    expect(isOfflineOrNetworkError(new Error("Load failed"))).toBe(true);
    expect(isOfflineOrNetworkError(new Error("No autorizado"))).toBe(false);
    expect(isOfflineOrNetworkError(null)).toBe(false);
  });

  it("resolves requested day, fallback next day, and cyclic advance", () => {
    const snapshot = {
      version: 1,
      clientId: "c1",
      clientRoutineId: "cr1",
      routineName: "Push Pull Legs",
      preferredWeightUnit: "kg",
      nextRoutineDayId: "day-2",
      routineDays: [
        { id: "day-1", name: "Push", day_number: 1, routine_exercises: [] },
        { id: "day-2", name: "Pull", day_number: 2, routine_exercises: [] },
        { id: "day-3", name: "Legs", day_number: 3, routine_exercises: [] },
      ],
      previousByExercise: {},
      personalRecords: [],
      mediaUrls: [],
      syncedAt: "2026-12-27T18:00:00.000Z",
    } as unknown as OfflineRoutineSnapshot;

    expect(resolveOfflineRoutineDay(snapshot)?.id).toBe("day-2");
    expect(resolveOfflineRoutineDay(snapshot, "day-3")?.id).toBe("day-3");
    expect(resolveOfflineRoutineDay(snapshot, "missing")?.id).toBe("day-2");
    expect(computeNextOfflineDayId(snapshot.routineDays, "day-2")).toBe("day-3");
    expect(computeNextOfflineDayId(snapshot.routineDays, "day-3")).toBe("day-1");
  });
});
