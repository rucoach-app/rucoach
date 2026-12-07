/**
 * Constancia semanal para entrenamiento de fuerza/hipertrofia (tendencia 2026).
 * Agrupa sesiones completadas por semana calendario (lunes–domingo en timezone local)
 * y calcula:
 * - bestWeeklyStreak: máxima racha histórica de semanas consecutivas con >= minSessionsPerWeek
 * - currentWeeklyStreak: racha activa actual (incluyendo semana en curso o semana anterior si esta aún no cierra)
 * - sessionsThisWeek: número de sesiones completadas en la semana calendario actual
 */

export const WEEKLY_STREAK_MIN_SESSIONS = 2

export type WeeklyConsistencyStats = {
  bestWeeklyStreak: number
  currentWeeklyStreak: number
  sessionsThisWeek: number
}

function getLocalDateParts(isoOrDate: string | Date, timeZone: string) {
  const d = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(d)
  const y = Number(parts.find((p) => p.type === 'year')?.value ?? '1970')
  const m = Number(parts.find((p) => p.type === 'month')?.value ?? '1')
  const day = Number(parts.find((p) => p.type === 'day')?.value ?? '1')
  return { y, m, day }
}

/**
 * Devuelve la clave del lunes de la semana calendario (en días UTC desde epoch / 7)
 * para un instante dado en la zona horaria indicada.
 */
export function weekIndexInTz(isoOrDate: string | Date, timeZone: string): number {
  const { y, m, day } = getLocalDateParts(isoOrDate, timeZone)
  const utcDay = Math.floor(Date.UTC(y, m - 1, day) / 86_400_000)
  // 1970-01-01 fue jueves (dow = 4 en 0=Dom..6=Sáb; en lunes=0..domingo=6 es 3)
  const mondayBasedDow = (((utcDay + 3) % 7) + 7) % 7
  const mondayUtcDay = utcDay - mondayBasedDow
  return Math.floor(mondayUtcDay / 7)
}

export function computeWeeklyConsistency(
  completedSessionIsos: string[],
  timeZone: string,
  now: Date = new Date(),
  minSessionsPerWeek: number = WEEKLY_STREAK_MIN_SESSIONS,
): WeeklyConsistencyStats {
  const countsByWeek = new Map<number, number>()
  for (const iso of completedSessionIsos) {
    if (!iso) continue
    const d = new Date(iso)
    if (Number.isNaN(d.getTime())) continue
    const wk = weekIndexInTz(d, timeZone)
    countsByWeek.set(wk, (countsByWeek.get(wk) ?? 0) + 1)
  }

  const currentWeek = weekIndexInTz(now, timeZone)
  const sessionsThisWeek = countsByWeek.get(currentWeek) ?? 0

  const qualifyingWeeks = [...countsByWeek.entries()]
    .filter(([, count]) => count >= minSessionsPerWeek)
    .map(([wk]) => wk)
    .sort((a, b) => a - b)

  let bestWeeklyStreak = 0
  let run = 0
  let prevWk: number | null = null

  for (const wk of qualifyingWeeks) {
    if (prevWk !== null && wk === prevWk + 1) {
      run += 1
    } else {
      run = 1
    }
    if (run > bestWeeklyStreak) bestWeeklyStreak = run
    prevWk = wk
  }

  // Racha activa: si esta semana ya califica, contamos hacia atrás desde esta semana.
  // Si esta semana aún está en curso y no llega al mínimo, no castigamos todavía: contamos desde la semana pasada.
  const qualifyingSet = new Set(qualifyingWeeks)
  let anchorWeek = qualifyingSet.has(currentWeek) ? currentWeek : currentWeek - 1
  let currentWeeklyStreak = 0
  while (qualifyingSet.has(anchorWeek)) {
    currentWeeklyStreak += 1
    anchorWeek -= 1
  }

  return {
    bestWeeklyStreak,
    currentWeeklyStreak,
    sessionsThisWeek,
  }
}
