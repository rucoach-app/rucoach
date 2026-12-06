'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Dumbbell,
  Flame,
  Play,
  Sparkles,
  TrendingUp,
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { formatDateKeyLocal } from '@/lib/calendar-date'
import { cn } from '@/lib/utils'

type DayInfo = {
  dateKey: string // YYYY-MM-DD
  inMonth: boolean
}

export type CalendarSessionItem = {
  id: string
  startedAt: string
  totalVolumeKg: number
  durationMinutes: number | null
  dayName: string | null
  focus: string | null
}

export type CalendarDayData = {
  count: number
  totalVolumeKg: number
  lastSessionAt?: string | null
  sessions: CalendarSessionItem[]
}

export type MonthWorkoutStats = {
  totalVolumeKg: number
  totalMinutes: number
  sessionCount: number
  uniqueDays: number
  avgVolumePerSession: number
  maxDayVolumeKg: number
}

function pad2(n: number) {
  return n.toString().padStart(2, '0')
}

function toDateKey(d: Date) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
}

function initialSelectedForMonth(
  year: number,
  monthIndex: number,
  todayKey: string,
  sessionsByDate: Record<string, CalendarDayData>,
) {
  const prefix = `${year}-${pad2(monthIndex + 1)}-`
  if (todayKey.startsWith(prefix)) {
    return todayKey
  }
  const trainedKeys = Object.keys(sessionsByDate)
    .filter((k) => k.startsWith(prefix))
    .sort()
  if (trainedKeys.length > 0) {
    return trainedKeys[trainedKeys.length - 1]
  }
  return `${prefix}01`
}

export function WorkoutCalendar({
  year,
  monthIndex,
  todayKey,
  timeZone = 'America/Mexico_City',
  isCurrentMonth = true,
  sessionsByDate,
  monthStats,
  prevMonthHref,
  nextMonthHref,
  todayMonthHref,
  latestActiveMonth,
}: {
  year: number
  monthIndex: number // 0-11
  todayKey: string
  timeZone?: string
  isCurrentMonth?: boolean
  sessionsByDate: Record<string, CalendarDayData>
  monthStats: MonthWorkoutStats
  prevMonthHref: string
  nextMonthHref: string
  todayMonthHref: string
  latestActiveMonth?: { href: string; label: string } | null
}) {
  const monthYmRef = useRef<string>('')
  const [selected, setSelected] = useState<string>(() =>
    initialSelectedForMonth(year, monthIndex, todayKey, sessionsByDate),
  )

  useEffect(() => {
    const ym = `${year}-${monthIndex}`
    if (monthYmRef.current === ym) return
    monthYmRef.current = ym
    setSelected(initialSelectedForMonth(year, monthIndex, todayKey, sessionsByDate))
  }, [year, monthIndex, todayKey, sessionsByDate])

  const { days, monthOnly, label, daysInMonth } = useMemo(() => {
    const first = new Date(year, monthIndex, 1)
    const totalDaysInMonth = new Date(year, monthIndex + 1, 0).getDate()
    const firstDayOfWeek = first.getDay() // 0 Sun - 6 Sat

    // Make grid start Monday
    const mondayIndex = (firstDayOfWeek + 6) % 7
    const gridStart = new Date(year, monthIndex, 1 - mondayIndex)

    const totalCells = mondayIndex + totalDaysInMonth > 35 ? 42 : 35
    const gridDays: DayInfo[] = []
    for (let i = 0; i < totalCells; i++) {
      const d = new Date(gridStart)
      d.setDate(gridStart.getDate() + i)
      gridDays.push({
        dateKey: toDateKey(d),
        inMonth: d.getMonth() === monthIndex,
      })
    }

    const rawMonth = first.toLocaleDateString('es-MX', {
      month: 'long',
    })
    const formattedMonth =
      rawMonth.charAt(0).toUpperCase() + rawMonth.slice(1)
    return {
      days: gridDays,
      monthOnly: formattedMonth,
      label: `${formattedMonth} ${year}`,
      daysInMonth: totalDaysInMonth,
    }
  }, [year, monthIndex])

  const selectedInfo = selected ? sessionsByDate[selected] : undefined
  const isSelectedToday = selected === todayKey
  const detailDateLabel = selected
    ? formatDateKeyLocal(selected, 'es-MX', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : ''

  const volumeShare =
    selectedInfo && monthStats.maxDayVolumeKg > 0
      ? Math.min(
          100,
          Math.round((selectedInfo.totalVolumeKg / monthStats.maxDayVolumeKg) * 100),
        )
      : 0

  const monthVolumeDisplay =
    monthStats.totalVolumeKg >= 1000
      ? `${(monthStats.totalVolumeKg / 1000).toFixed(1)}t`
      : `${Math.round(monthStats.totalVolumeKg).toLocaleString('es-MX')} kg`

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      {/* ─── TOP MONTHLY BENTO HERO (2026 Obsidian + Gold) ─── */}
      <div className="relative overflow-hidden rounded-3xl border border-border/80 bg-card p-4 shadow-md sm:p-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 size-60 rounded-full bg-[radial-gradient(circle,color-mix(in_oklch,var(--primary)_18%,transparent)_0%,transparent_70%)]"
        />
        <div className="relative z-10 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/12 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-[0.16em] text-primary">
                <CalendarDays className="size-3" />
                Resumen mensual
              </span>
              <span className="text-xs font-bold capitalize text-muted-foreground">
                {label}
              </span>
            </div>
            {latestActiveMonth && (
              <Button
                asChild
                variant="outline"
                size="sm"
                className="h-7 rounded-full border-primary/30 bg-primary/8 px-3 text-[11px] font-bold text-primary hover:bg-primary/15"
              >
                <Link href={latestActiveMonth.href} className="capitalize">
                  Ver último mes activo ({latestActiveMonth.label})
                </Link>
              </Button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
            <div className="rounded-2xl border border-border/60 bg-background/70 p-3 sm:p-3.5">
              <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                <Dumbbell className="size-3 text-primary" />
                Sesiones
              </span>
              <p className="mt-1 text-xl font-black tabular-nums text-primary sm:text-2xl">
                {monthStats.sessionCount}
              </p>
            </div>

            <div className="rounded-2xl border border-border/60 bg-background/70 p-3 sm:p-3.5">
              <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                <Flame className="size-3 text-primary" />
                Días activos
              </span>
              <p className="mt-1 text-xl font-black tabular-nums text-foreground sm:text-2xl">
                {monthStats.uniqueDays}
                <span className="ml-1 text-xs font-semibold text-muted-foreground">
                  / {daysInMonth}
                </span>
              </p>
            </div>

            <div className="rounded-2xl border border-border/60 bg-background/70 p-3 sm:p-3.5">
              <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                <TrendingUp className="size-3 text-primary" />
                Volumen
              </span>
              <p className="mt-1 text-xl font-black tabular-nums text-foreground sm:text-2xl">
                {monthVolumeDisplay}
              </p>
            </div>

            <div className="rounded-2xl border border-border/60 bg-background/70 p-3 sm:p-3.5">
              <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                <Clock className="size-3 text-primary" />
                Tiempo
              </span>
              <p className="mt-1 text-xl font-black tabular-nums text-foreground sm:text-2xl">
                {monthStats.totalMinutes > 0 ? `${monthStats.totalMinutes}m` : '—'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* ─── MAIN CALENDAR + DAY INSPECTOR BENTO ─── */}
      <div className="grid gap-5 lg:grid-cols-[1fr_minmax(300px,360px)] lg:items-start">
        {/* Calendar Grid Card */}
        <Card className="overflow-hidden rounded-3xl border-border/80 bg-card shadow-md">
          <CardHeader className="flex flex-col gap-3 border-b border-border/50 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            {/* Mobile-first native month switcher: arrows flank the full month + year so long names like "Septiembre 2026" never overflow */}
            <div className="flex w-full items-center justify-between gap-2 sm:w-auto sm:justify-start">
              <Button
                variant="outline"
                size="icon"
                className="size-9 shrink-0 rounded-xl border-border/70 bg-background/70 hover:border-primary/40 hover:text-primary sm:hidden"
                asChild
              >
                <Link href={prevMonthHref} aria-label="Mes anterior" prefetch>
                  <ChevronLeft className="size-4" aria-hidden />
                </Link>
              </Button>

              <div className="min-w-0 flex-1 text-center sm:text-left">
                <CardTitle className="flex flex-wrap items-baseline justify-center gap-x-1.5 text-lg font-black tracking-tight sm:justify-start sm:text-xl">
                  <span>{monthOnly}</span>
                  <span className="font-bold tabular-nums text-muted-foreground">
                    {year}
                  </span>
                </CardTitle>
                <p className="mt-0.5 text-[11px] font-semibold text-muted-foreground">
                  Toca cualquier día para ver el detalle
                </p>
              </div>

              <Button
                variant="outline"
                size="icon"
                className="size-9 shrink-0 rounded-xl border-border/70 bg-background/70 hover:border-primary/40 hover:text-primary sm:hidden"
                asChild
              >
                <Link href={nextMonthHref} aria-label="Mes siguiente" prefetch>
                  <ChevronRight className="size-4" aria-hidden />
                </Link>
              </Button>
            </div>

            {/* Mobile "Volver a hoy" pill when viewing another month */}
            {!isCurrentMonth && (
              <div className="flex justify-center sm:hidden">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 rounded-full border-primary/30 bg-primary/10 px-4 text-xs font-black text-primary hover:bg-primary/18"
                  asChild
                >
                  <Link href={todayMonthHref} prefetch>
                    Volver a hoy
                  </Link>
                </Button>
              </div>
            )}

            {/* Desktop controls */}
            <div className="hidden shrink-0 items-center gap-1.5 sm:flex">
              {!isCurrentMonth && (
                <Button
                  variant="outline"
                  size="sm"
                  className="h-9 rounded-xl border-primary/30 bg-primary/10 px-3 text-xs font-black text-primary hover:bg-primary/18"
                  asChild
                >
                  <Link href={todayMonthHref} prefetch>
                    Hoy
                  </Link>
                </Button>
              )}
              <Button
                variant="outline"
                size="icon"
                className="size-9 rounded-xl border-border/70 bg-background/70 hover:border-primary/40 hover:text-primary"
                asChild
              >
                <Link href={prevMonthHref} aria-label="Mes anterior" prefetch>
                  <ChevronLeft className="size-4" aria-hidden />
                </Link>
              </Button>
              <Button
                variant="outline"
                size="icon"
                className="size-9 rounded-xl border-border/70 bg-background/70 hover:border-primary/40 hover:text-primary"
                asChild
              >
                <Link href={nextMonthHref} aria-label="Mes siguiente" prefetch>
                  <ChevronRight className="size-4" aria-hidden />
                </Link>
              </Button>
            </div>
          </CardHeader>

          <CardContent className="flex flex-col gap-3 px-3 py-4 sm:gap-4 sm:px-6 sm:py-5">
            {/* Weekday Headers */}
            <div className="grid grid-cols-7 gap-1 sm:gap-2">
              {['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map((d) => (
                <div
                  key={d}
                  className="text-center text-[10px] font-black uppercase tracking-[0.14em] text-muted-foreground sm:text-[11px]"
                >
                  {d}
                </div>
              ))}
            </div>

            {/* Days Grid with Volume Intensity Shading */}
            <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
              {days.map((day) => {
                const info = sessionsByDate[day.dateKey]
                const hasSession = Boolean(info)
                const isToday = day.dateKey === todayKey
                const isSelected = Boolean(selected && day.dateKey === selected)
                const intensityRatio =
                  hasSession && monthStats.maxDayVolumeKg > 0
                    ? info.totalVolumeKg / monthStats.maxDayVolumeKg
                    : hasSession
                      ? 0.6
                      : 0
                const isHighIntensity = intensityRatio >= 0.72

                return (
                  <button
                    key={day.dateKey}
                    type="button"
                    onClick={() => setSelected(day.dateKey)}
                    aria-label={`${day.dateKey}${hasSession ? `, ${info.count} sesiones` : ''}${isToday ? ', Hoy' : ''}`}
                    className={cn(
                      'relative flex min-h-12 flex-col items-center justify-center rounded-2xl border px-1 py-1.5 transition-all duration-150 sm:min-h-[3.75rem]',
                      'touch-manipulation active:scale-[0.95]',
                      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                      !day.inMonth && 'opacity-35',
                      isSelected
                        ? 'z-10 border-primary bg-primary text-primary-foreground shadow-md shadow-primary/25 ring-2 ring-primary/30'
                        : hasSession
                          ? isHighIntensity
                            ? 'border-primary/45 bg-primary/20 text-foreground hover:border-primary/70'
                            : 'border-primary/30 bg-primary/10 text-foreground hover:border-primary/55'
                          : isToday
                            ? 'border-primary/60 bg-background text-foreground ring-1 ring-primary/30'
                            : day.inMonth
                              ? 'border-border/60 bg-background/70 text-foreground/90 hover:border-primary/35 hover:bg-muted/40'
                              : 'border-transparent bg-muted/15 text-muted-foreground',
                    )}
                  >
                    <span
                      className={cn(
                        'text-sm font-black tabular-nums leading-none',
                        isSelected
                          ? 'text-primary-foreground'
                          : isToday
                            ? 'text-primary'
                            : undefined,
                      )}
                    >
                      {Number(day.dateKey.split('-')[2])}
                    </span>

                    {/* Activity indicator dots / intensity bar */}
                    <div className="mt-1.5 flex h-2.5 items-center justify-center gap-0.5">
                      {hasSession ? (
                        <>
                          <span
                            className={cn(
                              'block size-1.5 rounded-full',
                              isSelected ? 'bg-primary-foreground' : 'bg-primary',
                            )}
                            aria-hidden
                          />
                          {info.count > 1 && (
                            <span
                              className={cn(
                                'text-[9px] font-black tabular-nums leading-none',
                                isSelected
                                  ? 'text-primary-foreground/90'
                                  : 'text-primary',
                              )}
                            >
                              ×{info.count}
                            </span>
                          )}
                        </>
                      ) : isToday ? (
                        <span
                          className={cn(
                            'text-[8px] font-black uppercase tracking-wider leading-none',
                            isSelected ? 'text-primary-foreground/90' : 'text-primary',
                          )}
                        >
                          Hoy
                        </span>
                      ) : null}
                    </div>
                  </button>
                )
              })}
            </div>

            {/* Compact Legend */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/50 pt-3 text-[11px] text-muted-foreground">
              <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2.5 rounded-full border border-primary/70 bg-background" />
                  Hoy
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2.5 rounded-full bg-primary/35 border border-primary/50" />
                  Entrenado
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2.5 rounded-full bg-primary" />
                  Día intenso
                </span>
              </div>
              {monthStats.sessionCount > 0 && (
                <span className="tabular-nums font-bold text-foreground/80">
                  Prom. {Math.round(monthStats.avgVolumePerSession).toLocaleString('es-MX')} kg/sesión
                </span>
              )}
            </div>
          </CardContent>
        </Card>

        {/* ─── DAY INSPECTOR PANEL ─── */}
        <Card className="overflow-hidden rounded-3xl border-border/80 bg-card shadow-md lg:sticky lg:top-[calc(96px+1.5rem)]">
          <CardHeader className="border-b border-border/50 px-5 py-4">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="text-base font-black tracking-tight">
                Detalle del día
              </CardTitle>
              {isSelectedToday && (
                <Badge className="rounded-full bg-primary/15 text-primary border border-primary/30 text-[10px] font-black uppercase tracking-wider">
                  Hoy
                </Badge>
              )}
            </div>
            <p className="mt-0.5 text-xs font-semibold capitalize text-muted-foreground">
              {detailDateLabel || 'Selecciona un día'}
            </p>
          </CardHeader>

          <CardContent className="flex flex-col gap-4 p-5">
            {selectedInfo ? (
              <>
                {/* Day Volume Card */}
                <div className="rounded-2xl border border-primary/25 bg-primary/8 p-4">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-[11px] font-black uppercase tracking-[0.14em] text-muted-foreground">
                      Volumen del día
                    </span>
                    <span className="whitespace-nowrap text-2xl font-black tabular-nums tracking-tight text-foreground">
                      {Math.round(selectedInfo.totalVolumeKg).toLocaleString('es-MX')}{' '}
                      <span className="text-sm font-bold text-primary">kg</span>
                    </span>
                  </div>
                  {monthStats.maxDayVolumeKg > 0 && (
                    <div className="mt-3 flex flex-col gap-1.5">
                      <div className="flex justify-between text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                        <span>vs. pico del mes</span>
                        <span className="tabular-nums text-primary">{volumeShare}%</span>
                      </div>
                      <Progress value={volumeShare} className="h-2 rounded-full" />
                    </div>
                  )}
                </div>

                {/* Sessions list for that day */}
                <div className="flex flex-col gap-2.5">
                  <span className="text-[10px] font-black uppercase tracking-[0.16em] text-muted-foreground">
                    Sesiones completadas ({selectedInfo.sessions.length})
                  </span>
                  {selectedInfo.sessions.map((s) => {
                    const timeStr = new Date(s.startedAt).toLocaleTimeString(
                      'es-MX',
                      {
                        hour: '2-digit',
                        minute: '2-digit',
                        timeZone,
                      },
                    )
                    return (
                      <Link
                        key={s.id}
                        href={`/client/workout/summary?sessionId=${s.id}`}
                        className="group flex items-center justify-between gap-3 rounded-2xl border border-border/70 bg-background/75 p-3.5 transition-all hover:border-primary/45 hover:bg-background"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-black tracking-tight text-foreground group-hover:text-primary transition-colors">
                            {s.dayName || 'Sesión de entrenamiento'}
                          </p>
                          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] font-semibold text-muted-foreground tabular-nums">
                            <span>{timeStr}</span>
                            {s.durationMinutes ? (
                              <>
                                <span className="opacity-40">•</span>
                                <span>{s.durationMinutes} min</span>
                              </>
                            ) : null}
                            <span className="opacity-40">•</span>
                            <span className="text-foreground/85">
                              {Math.round(s.totalVolumeKg).toLocaleString('es-MX')} kg
                            </span>
                          </p>
                        </div>
                        <ChevronRight className="size-4 shrink-0 text-muted-foreground group-hover:translate-x-0.5 group-hover:text-primary transition-all" />
                      </Link>
                    )
                  })}
                </div>
              </>
            ) : (
              <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border/70 bg-background/60 p-5 text-center">
                <div className="flex size-11 items-center justify-center rounded-2xl border border-primary/25 bg-primary/10 text-primary">
                  {isSelectedToday ? (
                    <Sparkles className="size-5" />
                  ) : (
                    <CalendarDays className="size-5" />
                  )}
                </div>
                <div>
                  <p className="text-sm font-black text-foreground">
                    {isSelectedToday
                      ? 'Aún no entrenas hoy'
                      : 'Día sin entrenamientos'}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
                    {isSelectedToday
                      ? 'Completa tu sesión de hoy para encender este día en dorado.'
                      : 'Día de descanso o sin sesiones registradas en esta fecha.'}
                  </p>
                </div>
                {isSelectedToday && (
                  <Button
                    asChild
                    size="sm"
                    className="mt-1 h-10 w-full rounded-xl font-black uppercase tracking-wider"
                  >
                    <Link href="/client/workout/start">
                      <Play className="mr-1.5 size-3.5 fill-current" />
                      Iniciar entrenamiento
                    </Link>
                  </Button>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
