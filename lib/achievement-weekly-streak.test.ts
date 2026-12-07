import { describe, expect, it } from 'vitest'
import { computeWeeklyConsistency } from './achievement-weekly-streak'

const TZ = 'America/Mexico_City'

describe('computeWeeklyConsistency', () => {
  it('returns zeros for empty session list', () => {
    const res = computeWeeklyConsistency([], TZ, new Date('2026-12-06T18:00:00-06:00'))
    expect(res).toEqual({
      bestWeeklyStreak: 0,
      currentWeeklyStreak: 0,
      sessionsThisWeek: 0,
    })
  })

  it('counts consecutive active weeks with >= 2 sessions and preserves current streak while week is in progress', () => {
    // Now is Wed Dec 2, 2026 (1 session so far this week)
    // Prev week (Nov 23-29): 3 sessions -> qualifies
    // Week before (Nov 16-22): 2 sessions -> qualifies
    const sessions = [
      '2026-11-17T10:00:00-06:00',
      '2026-11-20T10:00:00-06:00',
      '2026-11-23T10:00:00-06:00',
      '2026-11-25T10:00:00-06:00',
      '2026-11-28T10:00:00-06:00',
      '2026-12-01T10:00:00-06:00',
    ]
    const res = computeWeeklyConsistency(sessions, TZ, new Date('2026-12-02T12:00:00-06:00'))
    expect(res).toEqual({
      bestWeeklyStreak: 2,
      currentWeeklyStreak: 2,
      sessionsThisWeek: 1,
    })
  })

  it('increments current and best streak once current week hits minimum sessions', () => {
    const sessions = [
      '2026-11-24T10:00:00-06:00',
      '2026-11-27T10:00:00-06:00',
      '2026-12-01T10:00:00-06:00',
      '2026-12-03T10:00:00-06:00',
    ]
    const res = computeWeeklyConsistency(sessions, TZ, new Date('2026-12-04T12:00:00-06:00'))
    expect(res).toEqual({
      bestWeeklyStreak: 2,
      currentWeeklyStreak: 2,
      sessionsThisWeek: 2,
    })
  })

  it('tracks best historical streak separately when current streak is broken', () => {
    // 3 consecutive weeks in Oct, then gap, then 1 session this week
    const sessions = [
      '2026-10-05T10:00:00-06:00',
      '2026-10-08T10:00:00-06:00',
      '2026-10-12T10:00:00-06:00',
      '2026-10-15T10:00:00-06:00',
      '2026-10-19T10:00:00-06:00',
      '2026-10-22T10:00:00-06:00',
      '2026-12-02T10:00:00-06:00',
    ]
    const res = computeWeeklyConsistency(sessions, TZ, new Date('2026-12-06T12:00:00-06:00'))
    expect(res).toEqual({
      bestWeeklyStreak: 3,
      currentWeeklyStreak: 0,
      sessionsThisWeek: 1,
    })
  })
})
