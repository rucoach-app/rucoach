'use client'

import { TrendingUp, Flame, Dumbbell, Trophy } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader } from '@/components/ui/card'

export type ClientDashboardMetrics = {
  streakDays: number
  totalWorkouts: number
  totalVolume: number
  prsThisMonth: number
}

export function ClientDashboardCards({
  streakDays,
  totalWorkouts,
  totalVolume,
  prsThisMonth,
}: ClientDashboardMetrics) {
  const volumeTons = (totalVolume / 1000).toFixed(1)

  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-3.5">
      <Card className="overflow-hidden border-border/80 shadow-sm rounded-3xl bg-card transition-all hover:border-primary/35">
        <CardHeader className="p-3.5 pb-1.5 sm:p-4 sm:pb-2">
          <div className="flex items-center justify-between">
            <div className="size-9 sm:size-10 rounded-xl bg-primary/12 border border-primary/25 flex items-center justify-center shrink-0">
              <Flame className="size-4 sm:size-4.5 text-primary" strokeWidth={2.2} />
            </div>
            {streakDays >= 7 && (
              <Badge className="h-5 font-black text-[9px] uppercase tracking-widest px-2 bg-primary text-primary-foreground border-none rounded-full">
                HOT
              </Badge>
            )}
          </div>
        </CardHeader>
        <CardContent className="p-3.5 pt-1 sm:p-4 sm:pt-1.5">
          <p className="text-2xl sm:text-3xl font-black tracking-tight tabular-nums text-primary">
            {streakDays}d
          </p>
          <p className="text-[10px] font-black uppercase tracking-[0.16em] text-muted-foreground mt-1">
            Racha actual
          </p>
        </CardContent>
      </Card>

      <Card className="overflow-hidden border-border/80 shadow-sm rounded-3xl bg-card transition-all hover:border-primary/35">
        <CardHeader className="p-3.5 pb-1.5 sm:p-4 sm:pb-2">
          <div className="size-9 sm:size-10 rounded-xl bg-primary/12 border border-primary/25 flex items-center justify-center shrink-0">
            <Dumbbell className="size-4 sm:size-4.5 text-primary" strokeWidth={2.2} />
          </div>
        </CardHeader>
        <CardContent className="p-3.5 pt-1 sm:p-4 sm:pt-1.5">
          <p className="text-2xl sm:text-3xl font-black tracking-tight tabular-nums text-foreground">
            {totalWorkouts}
          </p>
          <p className="text-[10px] font-black uppercase tracking-[0.16em] text-muted-foreground mt-1">
            Sesiones
          </p>
        </CardContent>
      </Card>

      <Card className="overflow-hidden border-border/80 shadow-sm rounded-3xl bg-card transition-all hover:border-primary/35">
        <CardHeader className="p-3.5 pb-1.5 sm:p-4 sm:pb-2">
          <div className="size-9 sm:size-10 rounded-xl bg-primary/12 border border-primary/25 flex items-center justify-center shrink-0">
            <TrendingUp className="size-4 sm:size-4.5 text-primary" strokeWidth={2.2} />
          </div>
        </CardHeader>
        <CardContent className="p-3.5 pt-1 sm:p-4 sm:pt-1.5">
          <p className="text-2xl sm:text-3xl font-black tracking-tight tabular-nums text-foreground">
            {volumeTons}t
          </p>
          <p className="text-[10px] font-black uppercase tracking-[0.16em] text-muted-foreground mt-1">
            Volumen total
          </p>
        </CardContent>
      </Card>

      <Card className="overflow-hidden border-border/80 shadow-sm rounded-3xl bg-card transition-all hover:border-primary/35">
        <CardHeader className="p-3.5 pb-1.5 sm:p-4 sm:pb-2">
          <div className="flex items-center justify-between">
            <div className="size-9 sm:size-10 rounded-xl bg-primary/12 border border-primary/25 flex items-center justify-center shrink-0">
              <Trophy className="size-4 sm:size-4.5 text-primary" strokeWidth={2.2} />
            </div>
            {prsThisMonth > 0 && (
              <Badge className="h-5 font-black text-[9px] uppercase tracking-widest px-2 bg-primary/15 text-primary border border-primary/30 rounded-full">
                PR
              </Badge>
            )}
          </div>
        </CardHeader>
        <CardContent className="p-3.5 pt-1 sm:p-4 sm:pt-1.5">
          <p className="text-2xl sm:text-3xl font-black tracking-tight tabular-nums text-foreground">
            {prsThisMonth}
          </p>
          <p className="text-[10px] font-black uppercase tracking-[0.16em] text-muted-foreground mt-1">
            PRs este mes
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
