import type { PersonalRecord, RoutineDay, RoutineExercise } from "@/lib/types";
import type { PreviousExerciseLoad, WeightUnit } from "@/lib/weight-units";
import type { WorkoutCompletionData } from "@/app/actions/workout";

export type OfflineSnapshotRoutineDay = RoutineDay & {
  routine_exercises: (RoutineExercise & {
    exercises: any;
    is_overridden?: boolean;
    override_reason?: string | null;
  })[];
};

export interface OfflineRoutineSnapshot {
  version: 1;
  clientId: string;
  clientRoutineId: string | null;
  routineName: string;
  preferredWeightUnit: WeightUnit;
  nextRoutineDayId: string;
  routineDays: OfflineSnapshotRoutineDay[];
  previousByExercise: Record<string, PreviousExerciseLoad>;
  personalRecords: PersonalRecord[];
  mediaUrls: string[];
  syncedAt: string;
}

export interface PendingWorkoutRecord {
  clientSessionId: string;
  payload: WorkoutCompletionData;
  routineName: string;
  dayName: string;
  totalVolumeKg: number;
  setsCount: number;
  durationMinutes: number;
  queuedAt: string;
  retryCount: number;
  lastError?: string;
}

export function generateClientSessionId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  // RFC4122 v4 fallback for older browsers
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/**
 * Detecta si un error corresponde a falta de señal, corte de red o timeout
 * (donde debemos encolar el entrenamiento en IndexedDB en lugar de perderlo).
 */
export function isOfflineOrNetworkError(err: unknown): boolean {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return true;
  }
  if (!err) return false;
  if (err instanceof TypeError) return true;
  const message =
    err instanceof Error
      ? err.message
      : typeof err === "string"
        ? err
        : String(err);
  const lower = message.toLowerCase();
  return (
    lower.includes("failed to fetch") ||
    lower.includes("networkerror") ||
    lower.includes("network request failed") ||
    lower.includes("load failed") ||
    lower.includes("err_internet_disconnected") ||
    lower.includes("fetch failed") ||
    lower.includes("aborterror") ||
    lower.includes("timeout")
  );
}

/**
 * Selecciona qué día entrenar desde un snapshot offline:
 * prioridad a `requestedDayId`, luego `snapshot.nextRoutineDayId`, luego el primer día disponible.
 */
export function resolveOfflineRoutineDay(
  snapshot: OfflineRoutineSnapshot | null | undefined,
  requestedDayId?: string | null,
): OfflineSnapshotRoutineDay | null {
  if (!snapshot || !Array.isArray(snapshot.routineDays) || snapshot.routineDays.length === 0) {
    return null;
  }
  if (requestedDayId) {
    const exact = snapshot.routineDays.find((d) => d.id === requestedDayId);
    if (exact) return exact;
  }
  if (snapshot.nextRoutineDayId) {
    const next = snapshot.routineDays.find((d) => d.id === snapshot.nextRoutineDayId);
    if (next) return next;
  }
  return snapshot.routineDays[0] ?? null;
}

/**
 * Avanza cíclicamente el próximo día sugerido en el snapshot local tras finalizar
 * un entrenamiento offline (para que si entrena dos días sin señal, le toque el siguiente).
 */
export function computeNextOfflineDayId(
  days: { id: string }[],
  completedDayId: string,
): string | null {
  if (!days.length) return null;
  const idx = days.findIndex((d) => d.id === completedDayId);
  if (idx === -1) return days[0].id;
  return days[(idx + 1) % days.length].id;
}
