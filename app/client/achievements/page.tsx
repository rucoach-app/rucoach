import { getAuthUser } from "@/lib/auth-utils";
import { redirect } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Activity,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Dumbbell,
  Flame,
  Info,
  Medal,
  Play,
  Ruler,
  Scale,
  Shield,
  Sparkles,
  Target,
  TrendingUp,
  Trophy,
  Zap,
} from "lucide-react";
import { AchievementBadge } from "@/components/client/achievement-badge";
import { AchievementsCatalog } from "@/components/client/achievements-catalog";
import { AchievementsHubTabs } from "@/components/client/achievements-hub-tabs";
import { getLevelName, calculateLevel } from "@/lib/types";
import {
  getUserAchievements,
  resolveClientTotalSessions,
} from "@/lib/gamification";
import { WEEKLY_STREAK_MIN_SESSIONS } from "@/lib/achievement-weekly-streak";
import {
  DIFFICULTY_TIERS,
  type DifficultyTierId,
  achievementActionMeta,
  achievementCategoryLabel,
  achievementDifficultyMeta,
  computeCareerTonnageComparison,
  computeSymmetryStandards,
  formatAchievementProgress,
  formatKg,
} from "@/lib/achievements-ui";
import { cn } from "@/lib/utils";
import {
  CLIENT_DATA_PAGE_SHELL,
  ClientStackPageHeader,
} from "@/components/client/client-app-page-parts";

export default async function ClientAchievementsPage() {
  const user = await getAuthUser();
  if (!user) redirect("/auth/login");

  const supabase = await createClient();

  const [
    { data: profile },
    { unlocked: userAchievements, locked: lockedAchievements, progress, metrics },
    totalSessions,
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("xp_points, level, full_name, avatar_url, streak_days")
      .eq("id", user.id)
      .single(),
    getUserAchievements(user.id),
    resolveClientTotalSessions(user.id),
  ]);

  const levelInfo = calculateLevel(profile?.xp_points || 0);
  const levelName = getLevelName(levelInfo.level);

  const uaAchievements = userAchievements
    .map((ua) => ua.achievements)
    .filter(Boolean) as NonNullable<
    (typeof userAchievements)[number]["achievements"]
  >[];

  const unlockedAchievementIds = new Set(uaAchievements.map((a) => a.id));
  const allAchievements = [
    ...uaAchievements,
    ...lockedAchievements.filter((a) => !unlockedAchievementIds.has(a.id)),
  ];

  const unlockedCount = userAchievements.length;
  const totalCount = allAchievements.length;
  const unlockedPercentage =
    totalCount > 0 ? Math.round((unlockedCount / totalCount) * 100) : 0;

  const { data: leaderboardData, error: leaderboardError } = await supabase
    .from("leaderboard")
    .select("*")
    .order("rank", { ascending: true })
    .limit(8);

  const leaderboard = leaderboardError ? [] : (leaderboardData ?? []);

  const recentlyUnlocked = [...userAchievements]
    .sort(
      (a, b) =>
        new Date(b.unlocked_at).getTime() - new Date(a.unlocked_at).getTime(),
    )
    .slice(0, 3);

  const streakDays = profile?.streak_days ?? 0;
  const progressById = Object.fromEntries(progress);

  // Weekly consistency stats (2026 hypertrophy-friendly streak)
  const sessionsThisWeek = metrics.sessionsThisWeek;
  const currentWeeklyStreak = metrics.currentWeeklyStreak;
  const weeklyGoalTarget = 3;
  const weekQualified = sessionsThisWeek >= WEEKLY_STREAK_MIN_SESSIONS;
  const sessionsRemainingToQualify = Math.max(
    0,
    WEEKLY_STREAK_MIN_SESSIONS - sessionsThisWeek,
  );

  // Symmetry Strength Standards & Career Tonnage
  const symmetry = computeSymmetryStandards(metrics);
  const tonnageInfo = computeCareerTonnageComparison(metrics.lifetimeVolumeKg);

  // Breakdown by Difficulty Tier (Bronce, Plata, Oro, Élite)
  const difficultyBreakdown = (
    ["common", "rare", "epic", "legendary"] as DifficultyTierId[]
  ).map((tierId) => {
    const meta = DIFFICULTY_TIERS[tierId];
    const items = allAchievements.filter(
      (a) => (a.rarity ?? "common") === tierId,
    );
    const unlockedInTier = items.filter((a) =>
      unlockedAchievementIds.has(a.id),
    ).length;
    return {
      meta,
      total: items.length,
      unlocked: unlockedInTier,
      percent:
        items.length > 0 ? Math.round((unlockedInTier / items.length) * 100) : 0,
    };
  });

  // Top 3 locked achievements closest to completion
  const nextUpAchievements = lockedAchievements
    .filter((a) => !unlockedAchievementIds.has(a.id))
    .map((a) => {
      const current = progressById[a.id] ?? 0;
      const { line, percent } = formatAchievementProgress(a, current, false);
      const action = achievementActionMeta(a);
      const difficulty = achievementDifficultyMeta(a.rarity);
      return { achievement: a, current, line, percent, action, difficulty };
    })
    .sort((a, b) => {
      if (b.percent !== a.percent) return b.percent - a.percent;
      return (a.achievement.xp_reward || 0) - (b.achievement.xp_reward || 0);
    })
    .slice(0, 3);

  const achievementsSubtitle = `${unlockedCount} de ${totalCount} hitos · ${totalSessions} sesiones · ${currentWeeklyStreak} ${currentWeeklyStreak === 1 ? "semana" : "semanas"} en racha`;

  /* ─── TAB 1: RESUMEN ─── */
  const overviewSlot = (
    <>
      {/* Meta de la Semana (Weekly Consistency Banner) */}
      <Card className="relative overflow-hidden rounded-3xl border-primary/30 bg-card shadow-md">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -right-20 size-52 rounded-full bg-[radial-gradient(circle,color-mix(in_oklch,var(--primary)_18%,transparent)_0%,transparent_70%)]"
        />
        <CardContent className="relative z-10 flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/12 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-[0.16em] text-primary">
                <Flame className="size-3" />
                Meta de la semana
              </span>
              {weekQualified ? (
                <Badge className="rounded-full border border-emerald-500/30 bg-emerald-500/12 px-2.5 py-0.5 text-[10px] font-bold text-emerald-500">
                  <CheckCircle2 className="mr-1 size-3" />
                  Semana activa cumplida
                </Badge>
              ) : (
                <span className="text-[11px] font-semibold text-muted-foreground">
                  Falta{sessionsRemainingToQualify === 1 ? "" : "n"}{" "}
                  <strong className="text-foreground tabular-nums">
                    {sessionsRemainingToQualify}
                  </strong>{" "}
                  {sessionsRemainingToQualify === 1 ? "sesión" : "sesiones"} para
                  asegurar tu racha semanal
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-baseline gap-2">
              <p className="text-2xl font-black tabular-nums tracking-tight text-foreground">
                {sessionsThisWeek}{" "}
                <span className="text-sm font-bold text-muted-foreground">
                  / {weeklyGoalTarget} sesiones esta semana
                </span>
              </p>
            </div>

            {/* 3-segment visual week tracker */}
            <div className="flex items-center gap-1.5 pt-0.5 max-w-xs">
              {[1, 2, 3].map((slot) => {
                const filled = sessionsThisWeek >= slot;
                return (
                  <div
                    key={slot}
                    className={cn(
                      "h-2 flex-1 rounded-full transition-all",
                      filled
                        ? "bg-primary shadow-xs shadow-primary/30"
                        : "bg-muted/60",
                    )}
                  />
                );
              })}
            </div>
            <p className="text-[11px] font-medium text-muted-foreground">
              Tus días de descanso no rompen tu racha semanal: con{" "}
              <strong className="text-foreground">2+ sesiones</strong> por semana
              sumas semanas consecutivas.
            </p>
          </div>

          <Button
            asChild
            className="h-11 shrink-0 rounded-2xl px-5 font-black shadow-md shadow-primary/20"
          >
            <Link href="/client/routines">
              <Play className="mr-2 size-4 fill-current" />
              {weekQualified ? "Sumar otra sesión" : "Entrenar ahora"}
            </Link>
          </Button>
        </CardContent>
      </Card>

      {/* En Puerta · Próximos a Desbloquear */}
      {nextUpAchievements.length > 0 && (
        <section
          className="flex flex-col gap-4"
          aria-label="Próximos retos a desbloquear"
        >
          <div className="flex flex-col gap-1">
            <h2 className="flex items-center gap-2 text-lg font-black tracking-tight">
              <Zap className="size-5 text-primary" aria-hidden />
              En Puerta · Próximos a Desbloquear
            </h2>
            <p className="text-[11px] font-semibold text-muted-foreground">
              Tus 3 objetivos más cercanos para subir de nivel
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {nextUpAchievements.map(
              ({ achievement, line, percent, action, difficulty }) => (
                <Card
                  key={achievement.id}
                  className="group relative flex flex-col justify-between overflow-hidden rounded-3xl border-border/80 bg-card shadow-md transition-all hover:border-primary/40"
                >
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between gap-3">
                      <AchievementBadge
                        achievement={achievement}
                        unlocked={false}
                        size="md"
                      />
                      <div className="flex flex-col items-end gap-1.5">
                        <Badge className="rounded-full border border-primary/25 bg-primary/12 text-[10px] font-black tabular-nums text-primary">
                          <Sparkles className="mr-1 size-3" />+
                          {achievement.xp_reward} XP
                        </Badge>
                        <Badge
                          variant="outline"
                          className={cn(
                            "rounded-full text-[10px] font-bold",
                            difficulty.badgeClass,
                          )}
                        >
                          {difficulty.shortLabel}
                        </Badge>
                      </div>
                    </div>
                    <div className="mt-3">
                      <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                        {achievementCategoryLabel(achievement.category)}
                      </span>
                      <CardTitle className="mt-0.5 text-base font-black leading-snug tracking-tight transition-colors group-hover:text-primary">
                        {achievement.name}
                      </CardTitle>
                      {achievement.description && (
                        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                          {achievement.description}
                        </p>
                      )}
                    </div>
                  </CardHeader>

                  <CardContent className="flex flex-col gap-3.5 pt-0">
                    <div className="flex flex-col gap-1.5 rounded-2xl border border-border/60 bg-background/70 p-3">
                      <div className="flex items-center justify-between text-[11px] font-bold">
                        <span className="truncate pr-2 text-muted-foreground">
                          {line}
                        </span>
                        <span className="shrink-0 font-black tabular-nums text-primary">
                          {percent}%
                        </span>
                      </div>
                      <div className="relative h-2 w-full overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-primary transition-all duration-700 ease-out"
                          style={{ width: `${Math.max(5, percent)}%` }}
                        />
                      </div>
                    </div>

                    <Button
                      asChild
                      variant="secondary"
                      size="sm"
                      className="w-full justify-between rounded-xl text-xs font-bold transition-colors group-hover:bg-primary group-hover:text-primary-foreground"
                    >
                      <Link href={action.href}>
                        <span>{action.label}</span>
                        <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
                      </Link>
                    </Button>
                  </CardContent>
                </Card>
              ),
            )}
          </div>
        </section>
      )}

      {/* Muro de Títulos Recientes */}
      {recentlyUnlocked.length > 0 && (
        <section className="flex flex-col gap-4" aria-label="Últimos hitos">
          <div className="flex flex-col gap-1">
            <h2 className="flex items-center gap-2 text-lg font-black tracking-tight">
              <Target className="size-5 text-primary" aria-hidden />
              Muro de Títulos Recientes
            </h2>
            <p className="text-[11px] font-semibold text-muted-foreground">
              Tus reconocimientos desbloqueados más recientes
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {recentlyUnlocked.map((ua) => (
              <Card
                key={ua.id}
                className="group overflow-hidden rounded-3xl border-border/80 bg-card shadow-md transition-all hover:border-primary/40"
              >
                <CardContent className="flex flex-col items-center gap-4 p-6 text-center">
                  <AchievementBadge
                    achievement={ua.achievements!}
                    unlocked
                    size="xl"
                    showMilestoneBadge
                  />
                  <div className="flex flex-col items-center gap-1.5">
                    <Badge
                      variant="secondary"
                      className="rounded-full border border-primary/25 bg-primary/12 text-[10px] font-black text-primary"
                    >
                      +{ua.achievements!.xp_reward} XP ganados
                    </Badge>
                    <p className="mt-1 text-base font-black leading-tight tracking-tight text-foreground transition-colors group-hover:text-primary">
                      {ua.achievements!.name}
                    </p>
                    {ua.achievements!.description && (
                      <p className="line-clamp-2 max-w-[240px] text-xs text-muted-foreground">
                        {ua.achievements!.description}
                      </p>
                    )}
                    <p className="mt-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground/70">
                      {new Date(ua.unlocked_at).toLocaleDateString("es-MX", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      )}

      {/* Medallero por Nivel de Dificultad */}
      <Card className="overflow-hidden rounded-3xl border-border/80 bg-card shadow-md">
        <CardHeader className="border-b border-border/50 px-5 py-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-primary/25 bg-primary/12 text-primary">
                <Shield className="size-4.5" />
              </div>
              <div>
                <CardTitle className="text-base font-black tracking-tight sm:text-lg">
                  Medallero por Nivel de Dificultad
                </CardTitle>
                <p className="text-xs font-medium text-muted-foreground">
                  Progresión escalonada de Bronce a Élite
                </p>
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-5 sm:p-6">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {difficultyBreakdown.map(({ meta, unlocked, total, percent }) => (
              <div
                key={meta.id}
                className="flex min-w-0 flex-col gap-2 rounded-2xl border border-border/60 bg-background/70 p-3.5"
              >
                <div className="flex min-w-0 flex-wrap items-center justify-between gap-1.5">
                  <Badge
                    variant="outline"
                    className={cn(
                      "min-w-0 max-w-full truncate rounded-full px-2 py-0.5 text-[10px] font-black",
                      meta.badgeClass,
                    )}
                  >
                    {meta.shortLabel}
                  </Badge>
                  <span className="shrink-0 text-xs font-black tabular-nums text-foreground">
                    {unlocked}/{total}
                  </span>
                </div>
                <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className={cn(
                      "h-full rounded-full bg-gradient-to-r transition-all duration-500",
                      meta.gradientClass,
                    )}
                    style={{ width: `${percent}%` }}
                  />
                </div>
                <p className="text-[11px] leading-snug text-muted-foreground">
                  {meta.description}
                </p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </>
  );

  /* ─── TAB 2: FUERZA Y GYM ─── */
  const strengthSlot = (
    <>
      <section
        className="flex flex-col gap-5"
        aria-label="Estándares de fuerza relativa y simetría"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-col gap-1">
            <h2 className="flex items-center gap-2 text-lg font-black tracking-tight">
              <Dumbbell className="size-5 text-primary" aria-hidden />
              Estándares de Fuerza y Simetría
            </h2>
            <p className="text-xs font-medium text-muted-foreground">
              Fuerza relativa real (1RM estimado vs. peso corporal) en los 4
              patrones básicos
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {symmetry.bodyWeightKg ? (
              <>
                <Badge
                  variant="outline"
                  className="rounded-full border-border/70 bg-card px-3 py-1 text-[11px] font-bold"
                >
                  Peso ref:{" "}
                  <span className="ml-1 font-black tabular-nums text-foreground">
                    {symmetry.bodyWeightKg} kg
                  </span>
                </Badge>
                <Badge
                  variant="outline"
                  className={cn(
                    "rounded-full px-3 py-1 text-[11px] font-black",
                    symmetry.overallTier
                      ? DIFFICULTY_TIERS[symmetry.overallTier].badgeClass
                      : "border-primary/30 bg-primary/10 text-primary",
                  )}
                >
                  {symmetry.overallRankLabel} · {symmetry.overallScore}/100
                </Badge>
                {symmetry.balanceScore !== null && (
                  <Badge
                    variant="outline"
                    className="rounded-full border-border/70 bg-card px-3 py-1 text-[11px] font-bold text-muted-foreground"
                  >
                    Simetría:{" "}
                    <span className="ml-1 font-black tabular-nums text-foreground">
                      {symmetry.balanceScore}%
                    </span>
                  </Badge>
                )}
              </>
            ) : (
              <Button
                asChild
                size="sm"
                variant="outline"
                className="h-9 rounded-xl border-primary/30 bg-primary/10 text-xs font-bold text-primary hover:bg-primary/20"
              >
                <Link href="/client/measurements">
                  <Ruler className="mr-1.5 size-3.5" />
                  Registrar peso corporal para activar estándares
                </Link>
              </Button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {symmetry.lifts.map((lift) => {
            const tierMeta = lift.currentTier
              ? DIFFICULTY_TIERS[lift.currentTier]
              : null;
            return (
              <Card
                key={lift.key}
                className="overflow-hidden rounded-3xl border-border/80 bg-card shadow-md transition-colors hover:border-primary/35"
              >
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                        {lift.patternLabel}
                      </span>
                      <CardTitle className="mt-0.5 text-base font-black tracking-tight text-foreground">
                        {lift.name}
                      </CardTitle>
                    </div>
                    <Badge
                      variant="outline"
                      className={cn(
                        "rounded-full text-[10px] font-black uppercase tracking-wider",
                        tierMeta
                          ? tierMeta.badgeClass
                          : "border-border/60 bg-background/70 text-muted-foreground",
                      )}
                    >
                      {tierMeta ? tierMeta.shortLabel : lift.currentTierLabel}
                    </Badge>
                  </div>
                </CardHeader>

                <CardContent className="flex flex-col gap-4 pt-0">
                  <div className="flex items-baseline justify-between rounded-2xl border border-border/60 bg-background/70 px-4 py-3">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                        Mejor 1RM Estimado
                      </p>
                      <p className="mt-0.5 text-2xl font-black tabular-nums tracking-tight text-foreground">
                        {lift.estimated1RmKg > 0
                          ? `${lift.estimated1RmKg} kg`
                          : "Sin registro"}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                        Fuerza Relativa
                      </p>
                      <p className="mt-0.5 text-xl font-black tabular-nums text-primary">
                        {lift.bwRatio > 0 ? `${lift.bwRatio.toFixed(2)}x PC` : "—"}
                      </p>
                    </div>
                  </div>

                  {/* 4-Step Symmetry Ladder */}
                  <div className="grid grid-cols-4 gap-1.5">
                    {lift.steps.map((step) => {
                      const stepMeta = DIFFICULTY_TIERS[step.tier];
                      return (
                        <div
                          key={step.tier}
                          className={cn(
                            "flex flex-col items-center justify-center rounded-xl border px-2 py-2 text-center transition-all",
                            step.achieved
                              ? stepMeta.badgeClass
                              : "border-border/60 bg-background/50 text-muted-foreground opacity-75",
                          )}
                        >
                          <div className="flex items-center gap-1 text-[10px] font-black uppercase">
                            {step.achieved && (
                              <CheckCircle2 className="size-3 shrink-0" />
                            )}
                            <span>{step.shortLabel}</span>
                          </div>
                          <span className="mt-0.5 text-xs font-black tabular-nums">
                            {step.ratio}x
                          </span>
                          {step.targetKg !== null && (
                            <span className="text-[10px] font-semibold tabular-nums opacity-85">
                              {step.targetKg} kg
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  <div className="pt-0.5 text-xs text-muted-foreground">
                    {!symmetry.bodyWeightKg ? (
                      <span>
                        Registra tu peso corporal en{" "}
                        <Link
                          href="/client/measurements"
                          className="font-bold text-primary underline underline-offset-2"
                        >
                          Medidas
                        </Link>{" "}
                        para calcular tus metas en kg.
                      </span>
                    ) : lift.nextTierLabel && lift.nextTargetKg ? (
                      <span>
                        Próximo estándar ({lift.nextTierLabel}):{" "}
                        <strong className="font-black tabular-nums text-foreground">
                          {lift.nextTargetKg} kg
                        </strong>{" "}
                        {lift.kgNeededForNext ? (
                          <span className="font-bold tabular-nums text-primary">
                            (+{lift.kgNeededForNext} kg en 1RM)
                          </span>
                        ) : null}
                      </span>
                    ) : (
                      <span className="font-bold text-primary">
                        ¡Estándar Élite superado en {lift.name}!
                      </span>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* Tonelaje de Carrera */}
        <Card className="relative overflow-hidden rounded-3xl border-border/80 bg-card shadow-md">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-20 -right-20 size-52 rounded-full bg-[radial-gradient(circle,color-mix(in_oklch,var(--primary)_14%,transparent)_0%,transparent_70%)]"
          />
          <CardContent className="relative z-10 flex flex-col gap-5 p-5 sm:p-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex max-w-xl flex-col gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge className="rounded-full border border-primary/30 bg-primary/12 text-[10px] font-black uppercase tracking-wider text-primary">
                  <Scale className="mr-1 size-3" />
                  Tonelaje de Carrera
                </Badge>
                {symmetry.strongestLift && symmetry.focusLift && (
                  <span className="text-[11px] font-semibold text-muted-foreground">
                    Dominante:{" "}
                    <strong className="text-foreground">
                      {symmetry.strongestLift.name}
                    </strong>{" "}
                    · Foco sugerido:{" "}
                    <strong className="text-primary">
                      {symmetry.focusLift.name}
                    </strong>
                  </span>
                )}
              </div>
              <h3 className="text-lg font-black tracking-tight text-foreground sm:text-xl">
                {tonnageInfo.currentHeadline}
              </h3>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {tonnageInfo.currentDetail}
              </p>
              <div className="mt-1 flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  <span>Meta: {tonnageInfo.nextMilestoneLabel}</span>
                  <span className="font-black tabular-nums text-primary">
                    {tonnageInfo.progressPercent}%
                  </span>
                </div>
                <div className="relative h-2 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary transition-all duration-700"
                    style={{
                      width: `${Math.max(3, tonnageInfo.progressPercent)}%`,
                    }}
                  />
                </div>
              </div>
            </div>

            <div className="grid shrink-0 grid-cols-3 gap-2.5 sm:gap-3">
              <div className="flex flex-col justify-center rounded-2xl border border-border/60 bg-background/70 px-3 py-3 text-center">
                <span className="text-base font-black tabular-nums text-foreground sm:text-xl">
                  {formatKg(metrics.lifetimeVolumeKg)}
                </span>
                <span className="mt-0.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  Total Carrera
                </span>
              </div>
              <div className="flex flex-col justify-center rounded-2xl border border-border/60 bg-background/70 px-3 py-3 text-center">
                <span className="text-base font-black tabular-nums text-foreground sm:text-xl">
                  {formatKg(metrics.maxVolumeKg)}
                </span>
                <span className="mt-0.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  Mejor Sesión
                </span>
              </div>
              <div className="flex flex-col justify-center rounded-2xl border border-border/60 bg-background/70 px-3 py-3 text-center">
                <span className="text-base font-black tabular-nums text-primary sm:text-xl">
                  {metrics.prCount}
                </span>
                <span className="mt-0.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  Marcas PR
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      </section>

      {/* Hall of Fame */}
      {leaderboard.length > 0 && (
        <section className="flex flex-col gap-4" aria-label="Actividad en el gym">
          <div className="flex flex-col gap-1">
            <h2 className="flex items-center gap-2 text-lg font-black tracking-tight">
              <TrendingUp className="size-5 text-primary" aria-hidden />
              Hall of Fame
            </h2>
            <p className="text-xs font-medium text-muted-foreground">
              Compañeros con más actividad de esta temporada
            </p>
          </div>
          <Card className="overflow-hidden rounded-3xl border-border/80 bg-card shadow-md">
            <CardContent className="p-0">
              <ul className="divide-y divide-border/50">
                {leaderboard.map((entry) => {
                  const displayRank = entry.rank ?? 0;
                  const name = entry.full_name?.trim() || "Sin nombre";
                  const isTopThree = displayRank <= 3;
                  return (
                    <li
                      key={entry.id}
                      className={cn(
                        "flex items-center gap-3 px-4 py-3.5 transition-colors sm:gap-4 sm:px-6",
                        entry.id === user.id
                          ? "bg-primary/10 ring-1 ring-inset ring-primary/25"
                          : "hover:bg-background/60",
                      )}
                    >
                      <span
                        className={cn(
                          "flex size-9 shrink-0 items-center justify-center rounded-xl text-sm font-black tabular-nums",
                          displayRank === 1
                            ? "bg-amber-500/20 text-amber-400"
                            : displayRank === 2
                              ? "bg-slate-400/20 text-slate-300"
                              : displayRank === 3
                                ? "bg-orange-500/20 text-orange-400"
                                : "bg-background/70 font-bold text-muted-foreground",
                        )}
                      >
                        #{displayRank}
                      </span>
                      <div className="relative shrink-0">
                        <div
                          className={cn(
                            "size-10 overflow-hidden rounded-2xl border-2 bg-background shadow-sm",
                            isTopThree ? "border-primary/50" : "border-border",
                          )}
                        >
                          {entry.avatar_url ? (
                            <Image
                              src={entry.avatar_url}
                              alt=""
                              width={40}
                              height={40}
                              className="size-full object-cover"
                            />
                          ) : (
                            <div className="flex size-full items-center justify-center bg-primary text-xs font-black text-primary-foreground">
                              {name[0]?.toUpperCase() ?? "?"}
                            </div>
                          )}
                        </div>
                        {isTopThree && (
                          <div className="absolute -top-1.5 -right-1.5 flex size-5 items-center justify-center rounded-full bg-background ring-1 ring-border shadow-sm">
                            <Medal
                              className={cn(
                                "size-3.5",
                                displayRank === 1
                                  ? "text-amber-400"
                                  : displayRank === 2
                                    ? "text-slate-300"
                                    : "text-orange-400",
                              )}
                            />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-black leading-none tracking-tight">
                          {name}
                          {entry.id === user.id && (
                            <Badge className="ms-2 h-4 border-none bg-primary px-1.5 align-middle text-[9px] font-black uppercase tracking-widest text-primary-foreground">
                              Tú
                            </Badge>
                          )}
                        </p>
                        <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                          {getLevelName(entry.level)}
                        </p>
                      </div>
                      <div className="shrink-0 text-end">
                        <p className="text-sm font-black leading-none tracking-tight tabular-nums text-primary">
                          {entry.xp_points.toLocaleString()} XP
                        </p>
                        <p className="mt-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                          {entry.achievements_count} Hitos
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </CardContent>
          </Card>
        </section>
      )}
    </>
  );

  /* ─── TAB 3: CATÁLOGO ─── */
  const catalogSlot = (
    <section className="flex flex-col gap-4" aria-label="Catálogo de hitos">
      <div className="flex flex-col gap-1">
        <h2 className="flex items-center gap-2 text-lg font-black tracking-tight">
          <Activity className="size-5 text-primary" aria-hidden />
          Biblioteca de Logros
        </h2>
        <p className="text-xs font-medium text-muted-foreground">
          Explora los {totalCount} hitos disponibles, filtra por categoría o
          dificultad y comparte tus medallas
        </p>
      </div>
      <Card className="overflow-hidden rounded-3xl border-border/80 bg-card shadow-md">
        <CardContent className="p-2 sm:p-4">
          <AchievementsCatalog
            achievements={allAchievements}
            userAchievements={userAchievements}
            progressById={progressById}
          />
        </CardContent>
      </Card>
    </section>
  );

  return (
    <>
      <ClientStackPageHeader
        title="Hitos y Logros"
        subtitle={achievementsSubtitle}
      />
      <div className={`${CLIENT_DATA_PAGE_SHELL} flex flex-col gap-6`}>
        {/* ─── ATHLETE RANK HERO (2026 Obsidian + Gold) ─── */}
        <section aria-label="Resumen de progreso">
          <Card className="relative overflow-hidden rounded-3xl border-border/80 bg-card shadow-md">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 -right-24 size-64 rounded-full bg-[radial-gradient(circle,color-mix(in_oklch,var(--primary)_20%,transparent)_0%,transparent_70%)]"
            />
            <CardContent className="relative z-10 flex flex-col gap-6 p-5 sm:p-7">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/12 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-[0.18em] text-primary">
                      <Medal className="size-3" />
                      Rango del Atleta
                    </span>
                  </div>
                  <div className="flex flex-wrap items-baseline gap-2.5">
                    <h2 className="text-3xl font-black tracking-tighter text-foreground sm:text-4xl">
                      Nivel {levelInfo.level}
                    </h2>
                    <span className="text-xs font-bold uppercase tracking-[0.16em] text-muted-foreground">
                      {levelName}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-3 sm:flex-col sm:items-end sm:gap-1">
                  <Badge className="rounded-xl border-none bg-primary px-3.5 py-1.5 text-xs font-black tabular-nums text-primary-foreground shadow-sm">
                    {levelInfo.currentXP.toLocaleString()} XP
                  </Badge>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                    Acumulado Total
                  </span>
                </div>
              </div>

              {/* XP Progress Bar */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-widest">
                  <span className="text-primary">Nivel {levelInfo.level}</span>
                  <span className="text-muted-foreground">
                    Nivel {levelInfo.level + 1}
                  </span>
                </div>
                <div className="relative h-3.5 w-full overflow-hidden rounded-full border border-border/60 bg-background/80 p-0.5">
                  <div
                    className="h-full rounded-full bg-primary transition-all duration-700 ease-out shadow-sm shadow-primary/30"
                    style={{ width: `${Math.max(4, levelInfo.progress)}%` }}
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-muted-foreground">
                  <p className="tabular-nums">
                    <span className="font-black text-foreground">
                      {levelInfo.currentXP.toLocaleString()}
                    </span>{" "}
                    / {levelInfo.xpForNextLevel.toLocaleString()} XP
                  </p>
                  <p>
                    Faltan{" "}
                    <span className="font-black tabular-nums text-primary">
                      {(
                        levelInfo.xpForNextLevel - levelInfo.currentXP
                      ).toLocaleString()}{" "}
                      XP
                    </span>{" "}
                    para Nivel {levelInfo.level + 1}
                  </p>
                </div>
              </div>

              {/* 3 High-Contrast Bento KPIs */}
              <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
                <div className="flex min-w-0 flex-col justify-between rounded-2xl border border-border/60 bg-background/70 p-3.5 sm:p-4.5">
                  <div className="flex items-center justify-between gap-1">
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                      <Trophy className="size-3.5 shrink-0 text-primary" />
                      <span className="truncate">Hitos</span>
                    </span>
                    <span className="hidden rounded-md bg-card px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-muted-foreground sm:inline">
                      {unlockedCount}/{totalCount}
                    </span>
                  </div>
                  <p className="mt-2 text-2xl font-black tabular-nums tracking-tight text-foreground sm:text-3xl">
                    {unlockedPercentage}%
                  </p>
                </div>

                <div className="flex min-w-0 flex-col justify-between rounded-2xl border border-border/60 bg-background/70 p-3.5 sm:p-4.5">
                  <div className="flex items-center justify-between gap-1">
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                      <CalendarDays className="size-3.5 shrink-0 text-primary" />
                      <span className="truncate">Sesiones</span>
                    </span>
                    <span className="hidden rounded-md bg-card px-1.5 py-0.5 text-[10px] font-bold text-muted-foreground sm:inline">
                      +100 XP
                    </span>
                  </div>
                  <p className="mt-2 text-2xl font-black tabular-nums tracking-tight text-foreground sm:text-3xl">
                    {totalSessions}
                  </p>
                </div>

                <div className="flex min-w-0 flex-col justify-between rounded-2xl border border-primary/25 bg-background/70 p-3.5 sm:p-4.5">
                  <div className="flex items-center justify-between gap-1">
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-primary">
                      <Flame className="size-3.5 shrink-0 text-primary" />
                      <span className="truncate">Racha</span>
                    </span>
                    {streakDays > 0 && (
                      <span className="hidden rounded-md bg-primary/12 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-primary sm:inline">
                        {streakDays}d
                      </span>
                    )}
                  </div>
                  <p className="mt-2 text-2xl font-black tabular-nums tracking-tight text-primary sm:text-3xl">
                    {currentWeeklyStreak}
                    <span className="ml-1 text-xs font-bold text-muted-foreground">
                      sem
                    </span>
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </section>

        {/* ─── 3-TAB HUB (Resumen | Fuerza | Catálogo) ─── */}
        <AchievementsHubTabs
          overviewSlot={overviewSlot}
          strengthSlot={strengthSlot}
          catalogSlot={catalogSlot}
          unlockedCount={unlockedCount}
          totalCount={totalCount}
        />

        <Alert className="rounded-2xl border-border/60 bg-card/70 shadow-xs">
          <Info className="size-4 text-primary" aria-hidden />
          <AlertTitle className="text-xs font-black uppercase tracking-widest text-foreground">
            Sistema de Entrenamiento
          </AlertTitle>
          <AlertDescription className="mt-1 text-xs font-medium leading-relaxed text-muted-foreground">
            Tu XP se calcula con base en sesiones completadas (+100 XP), PRs
            nuevos (+200 XP), constancia semanal y logros desbloqueados. Premia
            la disciplina real respetando tus días de descanso.
          </AlertDescription>
        </Alert>
      </div>
    </>
  );
}
