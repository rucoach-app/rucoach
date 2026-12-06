'use client'

import Image from 'next/image'
import Link from 'next/link'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { CircularProgress } from '@/components/ui/circular-progress'
import { Badge } from '@/components/ui/badge'
import { ChevronRight, Activity } from 'lucide-react'
import type { LevelInfo } from '@/lib/types'
import { getLevelName } from '@/lib/types'

interface LevelProgressProps {
  levelInfo: LevelInfo
  username?: string
  avatarUrl?: string
}

export function LevelProgress({ levelInfo, username, avatarUrl }: LevelProgressProps) {
  const xpRemaining = levelInfo.xpForNextLevel - levelInfo.currentXP
  const levelName = getLevelName(levelInfo.level)

  return (
    <Card className="@container/level relative py-0 gap-0 overflow-hidden border-border/80 shadow-md rounded-3xl bg-card transition-all hover:border-primary/30">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-20 -right-20 size-52 rounded-full bg-[radial-gradient(circle,color-mix(in_oklch,var(--primary)_18%,transparent)_0%,transparent_70%)]"
      />
      <CardContent className="relative z-10 p-4 sm:p-6 @md/level:p-7">
        <div className="flex flex-col items-center gap-3.5 sm:gap-5 @md/level:flex-row @md/level:items-start @md/level:gap-7">
          <div className="relative group shrink-0">
            <CircularProgress
              value={levelInfo.progress}
              size={104}
              strokeWidth={5.5}
              showValue={false}
              className="text-primary relative z-10"
            >
              <div className="relative size-[84px] overflow-hidden rounded-full border-2 border-border/70 bg-muted shadow-lg">
                {avatarUrl ? (
                  <Image
                    src={avatarUrl}
                    alt={username ? `Foto de ${username}` : 'Foto de perfil'}
                    width={84}
                    height={84}
                    className="size-full object-cover transition-transform group-hover:scale-105 duration-300"
                    sizes="84px"
                  />
                ) : (
                  <div
                    className="flex size-full items-center justify-center bg-primary text-2xl font-black text-primary-foreground"
                    aria-hidden
                  >
                    {username?.[0]?.toUpperCase() || '?'}
                  </div>
                )}
              </div>
            </CircularProgress>

            <div className="absolute -bottom-1 -right-1 flex size-8 items-center justify-center rounded-full border-2 border-card bg-primary text-xs font-black text-primary-foreground shadow-md z-20 tabular-nums">
              {levelInfo.level}
            </div>
          </div>

          <div className="flex w-full min-w-0 flex-1 flex-col gap-3 sm:gap-4 text-center @md/level:text-left">
            <div className="flex flex-col items-center gap-1.5 @md/level:flex-row @md/level:items-center @md/level:justify-between">
              <div className="flex flex-col gap-0.5 min-w-0">
                <span className="text-[10px] font-black uppercase tracking-[0.18em] text-primary">
                  Nivel {levelInfo.level} · RU Coach
                </span>
                <h3 className="text-xl sm:text-2xl font-black tracking-tight text-foreground truncate">
                  {username || 'Tu progreso'}
                </h3>
              </div>
              <Badge className="w-fit shrink-0 font-black text-[10px] uppercase tracking-widest px-2.5 py-0.5 bg-primary/12 text-primary border border-primary/25 rounded-full">
                {levelName}
              </Badge>
            </div>

            <div className="flex flex-col gap-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <Activity className="size-3.5 text-primary shrink-0" aria-hidden />
                  Experiencia
                </span>
                <span className="tabular-nums text-foreground font-black">
                  {levelInfo.currentXP.toLocaleString('es-MX')}{' '}
                  <span className="text-muted-foreground/50 font-semibold mx-0.5">/</span>{' '}
                  {levelInfo.xpForNextLevel.toLocaleString('es-MX')} XP
                </span>
              </div>
              <div className="relative h-2 w-full bg-muted rounded-full overflow-hidden">
                <Progress value={levelInfo.progress} className="size-full" />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                <p className="text-xs font-medium text-muted-foreground">
                  Faltan{' '}
                  <span className="text-foreground font-black tabular-nums">
                    {xpRemaining.toLocaleString('es-MX')} XP
                  </span>
                </p>
                <Button
                  variant="ghost"
                  size="sm"
                  asChild
                  className="h-8 px-2.5 rounded-xl font-bold text-[11px] uppercase tracking-wider text-primary hover:bg-primary/10 hover:text-primary transition-all"
                >
                  <Link href="/client/achievements" className="flex items-center gap-1">
                    Ver hitos
                    <ChevronRight className="size-3.5" />
                  </Link>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
