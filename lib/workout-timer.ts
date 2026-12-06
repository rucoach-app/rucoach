export interface PersistedRestTimer {
  targetTimestamp: number | null;
  totalSeconds: number;
  pausedRemaining: number | null;
  minimized: boolean;
}

export interface ResolvedRestState {
  isResting: boolean;
  isPaused: boolean;
  isRestMinimized: boolean;
  restTime: number;
  totalRestTime: number;
  targetTimestamp: number | null;
  pausedRemaining: number | null;
  expiredWhileAway: boolean;
}

/**
 * Calcula los segundos transcurridos de la sesión desde `startMs` usando reloj de pared.
 * Nunca devuelve negativos ante pequeños desfases de reloj NTP al desbloquear el teléfono.
 */
export function computeElapsedSeconds(startMs: number, nowMs: number): number {
  if (!Number.isFinite(startMs) || !Number.isFinite(nowMs)) return 0;
  return Math.max(0, Math.floor((nowMs - startMs) / 1000));
}

/**
 * Calcula los segundos restantes de descanso hasta `targetMs` usando reloj de pared.
 */
export function computeRestRemainingSeconds(
  targetMs: number | null,
  nowMs: number,
): number {
  if (targetMs === null || !Number.isFinite(targetMs) || !Number.isFinite(nowMs)) {
    return 0;
  }
  return Math.max(0, Math.ceil((targetMs - nowMs) / 1000));
}

/**
 * Reconstruye el estado exacto del temporizador de descanso tras una recarga o desbloqueo del SO.
 */
export function resolveRestoredRestState(
  saved: PersistedRestTimer | undefined | null,
  nowMs: number,
): ResolvedRestState {
  const empty: ResolvedRestState = {
    isResting: false,
    isPaused: false,
    isRestMinimized: false,
    restTime: 0,
    totalRestTime: 90,
    targetTimestamp: null,
    pausedRemaining: null,
    expiredWhileAway: false,
  };

  if (!saved) return empty;

  const totalSeconds =
    Number.isFinite(saved.totalSeconds) && saved.totalSeconds > 0
      ? Math.round(saved.totalSeconds)
      : 90;

  if (
    saved.pausedRemaining !== null &&
    Number.isFinite(saved.pausedRemaining) &&
    saved.pausedRemaining > 0
  ) {
    const remaining = Math.round(saved.pausedRemaining);
    return {
      isResting: true,
      isPaused: true,
      isRestMinimized: Boolean(saved.minimized),
      restTime: remaining,
      totalRestTime: Math.max(totalSeconds, remaining),
      targetTimestamp: null,
      pausedRemaining: remaining,
      expiredWhileAway: false,
    };
  }

  if (saved.targetTimestamp !== null && Number.isFinite(saved.targetTimestamp)) {
    const remaining = computeRestRemainingSeconds(saved.targetTimestamp, nowMs);
    if (remaining > 0) {
      return {
        isResting: true,
        isPaused: false,
        isRestMinimized: Boolean(saved.minimized),
        restTime: remaining,
        totalRestTime: Math.max(totalSeconds, remaining),
        targetTimestamp: saved.targetTimestamp,
        pausedRemaining: null,
        expiredWhileAway: false,
      };
    }
    return {
      ...empty,
      totalRestTime: totalSeconds,
      expiredWhileAway: true,
    };
  }

  return empty;
}
