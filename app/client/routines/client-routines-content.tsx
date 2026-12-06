"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { getNextWorkoutDay } from "@/app/actions/routine-assignment";
import {
  CheckCircle2,
  ChevronRight,
  TrendingUp,
  Info,
  Dumbbell,
  CalendarDays,
  RefreshCw,
} from "lucide-react";
import Link from "next/link";
import { ExerciseDetailDrawer } from "@/components/client/exercise-detail-drawer";
import { ExerciseMedia } from "@/components/client/exercise-media";
import { ExerciseSwapDrawer } from "@/components/client/exercise-swap-drawer";
import { ScheduleOverrideDialog } from "@/components/client/schedule-override-dialog";
import {
  CLIENT_DATA_PAGE_SHELL,
  ClientStackPageHeader,
} from "@/components/client/client-app-page-parts";
import type { Exercise } from "@/lib/types";
import { exName } from "@/lib/exercise-i18n";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { cn } from "@/lib/utils";
import { WeeklyMuscleCoverage } from "@/components/anatomy/weekly-muscle-coverage";
import { computeRoutineMuscleVolume } from "@/lib/anatomy/muscles";

export interface RoutineSummary {
  id: string;
  name: string;
  duration_weeks: number | null;
  days_per_week: number;
  training_days_per_week: number;
  description: string | null;
}

export interface ClientRoutine {
  id: string;
  routine_id: string;
  current_week: number;
  current_day_index: number;
  is_active: boolean;
  routines: RoutineSummary;
}

export interface TrainDay {
  id: string;
  day_number: number;
  day_name?: string | null;
  is_rest_day?: boolean | null;
}

export interface Suggestion {
  exerciseId: string;
  exercise: string;
  suggestedWeight?: number;
  suggestedReps?: number;
  reason: string;
}

export interface ClientRoutinesContentProps {
  initialRoutines: ClientRoutine[];
  initialNextWorkout: Record<string, unknown> | null;
  initialSuggestions: Suggestion[];
  initialTrainDays: TrainDay[];
  initialScheduleRoutineId: string;
}

export function ClientRoutinesContent({
  initialRoutines,
  initialNextWorkout,
  initialSuggestions,
  initialTrainDays,
  initialScheduleRoutineId,
}: ClientRoutinesContentProps) {
  const [routines] = useState<ClientRoutine[]>(initialRoutines);
  const [nextWorkout, setNextWorkout] = useState<Record<
    string,
    unknown
  > | null>(initialNextWorkout);
  const [suggestions] = useState<Suggestion[]>(initialSuggestions);
  const [selectedExercise, setSelectedExercise] = useState<Exercise | null>(
    null,
  );
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  // --- Swap exercise ---
  const [swapDrawerOpen, setSwapDrawerOpen] = useState(false);
  const [swapTarget, setSwapTarget] = useState<{
    clientRoutineId: string;
    routineExerciseId: number;
    exercise: Exercise;
  } | null>(null);

  // --- Schedule override ---
  const [scheduleDialogOpen, setScheduleDialogOpen] = useState(false);
  const [scheduleRoutineId] = useState<string>(initialScheduleRoutineId);
  const [trainDays] = useState<TrainDay[]>(initialTrainDays);

  const handleExerciseClick = (exercise: Exercise) => {
    setSelectedExercise(exercise);
    setIsDrawerOpen(true);
  };

  if (routines.length === 0) {
    return (
      <>
        <ClientStackPageHeader
          title="Mis planes"
          subtitle="Sin rutinas asignadas · tu coach te asignará una pronto."
        />
        <div className={CLIENT_DATA_PAGE_SHELL}>
          <Empty className="rounded-3xl border-border/80 shadow-sm ring-1 ring-primary/5">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Dumbbell />
              </EmptyMedia>
              <EmptyTitle>Aún no tienes rutinas asignadas</EmptyTitle>
              <EmptyDescription>
                Cuando tu coach te asigne una rutina, verás aquí el plan semanal
                y el botón para iniciar tu siguiente sesión.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button asChild variant="outline">
                <Link href="/client/messages">Pedir rutina a mi coach</Link>
              </Button>
            </EmptyContent>
          </Empty>
        </div>
      </>
    );
  }

  const activeRoutines = routines.filter((r) => r.is_active).length;
  const routinesSubtitle = `${routines.length} ${routines.length === 1 ? "rutina asignada" : "rutinas asignadas"} · ${activeRoutines} ${activeRoutines === 1 ? "activa" : "activas"}`;

  return (
    <>
      <ClientStackPageHeader
        title="Mis planes"
        subtitle={routinesSubtitle}
      />
      <div
        className={`${CLIENT_DATA_PAGE_SHELL} flex flex-col gap-8 lg:grid lg:grid-cols-12 lg:items-start`}
      >
        <section className="order-1 flex min-w-0 flex-col gap-8 lg:order-2 lg:col-span-8">
          {routines.map((routine) => {
            const isContinuous =
              !routine.routines.duration_weeks ||
              routine.routines.duration_weeks <= 0;
            const progress = isContinuous
              ? 100
              : Math.min(
                  100,
                  Math.round(
                    (routine.current_week / routine.routines.duration_weeks!) *
                      100,
                  ),
                );
            const nw = nextWorkout as {
              isComplete?: boolean;
              message?: string;
              dayFocus?: string | null;
              suggestedAction?: string;
              isRestDay?: boolean;
              exercises?: Array<{
                id: string;
                sets: number;
                reps: string;
                notes?: string | null;
                is_overridden?: boolean;
                exercises?: Exercise | Exercise[] | null;
              }>;
            } | null;

            return (
              <Card
                key={routine.id}
                className="relative overflow-hidden border-border/80 shadow-md rounded-3xl bg-card"
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-24 -right-24 size-64 rounded-full bg-[radial-gradient(circle,color-mix(in_oklch,var(--primary)_18%,transparent)_0%,transparent_70%)]"
                />
                <CardHeader className="relative z-10 pb-5 pt-6 px-5 sm:px-7 border-b border-border/50">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex flex-col gap-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/12 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-[0.16em] text-primary">
                          <Dumbbell className="size-3" aria-hidden />
                          Plan Activo
                        </span>
                        {nw?.isComplete && (
                          <Badge className="font-black text-[10px] uppercase tracking-widest px-2.5 py-0.5 bg-success/15 text-success border border-success/35 rounded-full">
                            <CheckCircle2 className="size-3 mr-1" />
                            Completado
                          </Badge>
                        )}
                      </div>
                      <CardTitle className="text-xl sm:text-3xl font-black tracking-tight text-foreground">
                        {routine.routines.name}
                      </CardTitle>
                      {routine.routines.description && (
                        <p className="text-xs sm:text-sm font-medium text-muted-foreground leading-relaxed max-w-2xl">
                          {routine.routines.description}
                        </p>
                      )}
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="relative z-10 flex flex-col gap-6 p-5 sm:p-7">
                  {/* Progress & Bento Stats */}
                  <div className="grid gap-3 sm:grid-cols-12">
                    <div className="flex flex-col justify-between gap-3 rounded-2xl border border-border/60 bg-background/70 p-4 sm:col-span-7">
                      {isContinuous ? (
                        <div className="flex flex-col gap-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[10px] font-black uppercase tracking-[0.16em] text-primary">
                              Plan Continuo
                            </span>
                            <Badge
                              variant="outline"
                              className="border-primary/30 bg-primary/10 text-primary font-bold text-[10px] px-2.5 py-0.5 rounded-full"
                            >
                              Activo
                            </Badge>
                          </div>
                          <span className="text-xl font-black tracking-tight text-foreground">
                            Semana{" "}
                            <span className="tabular-nums text-primary">
                              {routine.current_week}
                            </span>
                          </span>
                          <p className="text-xs text-muted-foreground">
                            Vigencia vinculada a tu membresía activa.
                          </p>
                        </div>
                      ) : (
                        <>
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex flex-col">
                              <span className="text-[10px] font-black uppercase tracking-[0.16em] text-muted-foreground">
                                Progreso del ciclo
                              </span>
                              <span className="mt-0.5 text-lg font-black tracking-tight tabular-nums">
                                Semana {routine.current_week}{" "}
                                <span className="text-muted-foreground/50 font-bold">
                                  / {routine.routines.duration_weeks}
                                </span>
                              </span>
                            </div>
                            <span className="rounded-full border border-primary/30 bg-primary/12 px-2.5 py-1 text-xs font-black text-primary tabular-nums">
                              {progress}%
                            </span>
                          </div>
                          <Progress
                            value={progress}
                            className="h-2 bg-muted rounded-full"
                          />
                        </>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-3 sm:col-span-5">
                      <div className="flex flex-col justify-between rounded-2xl border border-border/60 bg-background/70 p-4">
                        <span className="text-[10px] font-black uppercase tracking-[0.14em] text-muted-foreground">
                          Por ciclo
                        </span>
                        <div className="mt-2 flex items-baseline gap-1.5">
                          <span className="text-2xl font-black tabular-nums text-foreground">
                            {routine.routines.training_days_per_week}
                          </span>
                          <span className="text-[11px] font-bold uppercase text-muted-foreground">
                            días
                          </span>
                        </div>
                      </div>
                      <div className="flex flex-col justify-between rounded-2xl border border-border/60 bg-background/70 p-4">
                        <span className="text-[10px] font-black uppercase tracking-[0.14em] text-muted-foreground">
                          Duración
                        </span>
                        <div className="mt-2 flex items-baseline gap-1.5">
                          {isContinuous ? (
                            <span className="text-base font-black text-primary">
                              Continuo
                            </span>
                          ) : (
                            <>
                              <span className="text-2xl font-black tabular-nums text-foreground">
                                {routine.routines.duration_weeks}
                              </span>
                              <span className="text-[11px] font-bold uppercase text-muted-foreground">
                                sem
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Next Session Area */}
                  {nw && (
                    <div className="flex flex-col gap-5 pt-6 border-t border-border/50">
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="size-2 rounded-full bg-primary animate-pulse" />
                        <h3 className="text-xs font-black uppercase tracking-[0.16em] text-foreground">
                          Tu Próxima Sesión
                        </h3>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="ml-auto h-8 gap-1.5 rounded-xl border-border/70 bg-background/70 px-3 text-xs font-bold text-foreground hover:border-primary/40 hover:text-primary"
                          onClick={() => setScheduleDialogOpen(true)}
                          aria-label="Cambiar sesión de hoy"
                        >
                          <CalendarDays className="size-3.5 text-primary" />
                          Cambiar día
                        </Button>
                      </div>

                      {nw.isComplete ? (
                        <div className="flex flex-col items-center justify-center py-6 text-center bg-background/60 rounded-2xl border border-dashed border-border/70">
                          <TrendingUp className="size-8 text-primary mb-2.5" />
                          <p className="font-black text-success text-base sm:text-lg">
                            {nw.message || "¡Objetivo cumplido!"}
                          </p>
                          <p className="text-xs sm:text-sm font-medium text-muted-foreground mt-1">
                            {nw.suggestedAction}
                          </p>
                        </div>
                      ) : (
                        <div className="flex flex-col gap-5">
                          <div className="rounded-2xl border border-primary/25 bg-primary/8 p-4">
                            <p className="text-sm sm:text-base font-black leading-snug text-foreground">
                              {nw.message}
                            </p>
                            {nw.dayFocus && (
                              <p className="mt-1 text-xs font-bold text-primary">
                                Enfoque: {nw.dayFocus}
                              </p>
                            )}
                            {nw.isRestDay && (
                              <p className="mt-1.5 text-xs sm:text-sm font-medium text-muted-foreground leading-relaxed">
                                Aprovecha hoy para optimizar tu recuperación. El descanso es parte del crecimiento.
                              </p>
                            )}
                          </div>

                          {!nw.isRestDay && (
                            <Button
                              asChild
                              className="h-13 w-full text-sm sm:text-base font-black uppercase tracking-widest rounded-2xl shadow-lg shadow-primary/20 transition-all hover:shadow-xl active:scale-[0.98]"
                            >
                              <Link href="/client/workout/start">
                                Iniciar Sesión Ahora
                                <ChevronRight className="size-5 ml-1.5" />
                              </Link>
                            </Button>
                          )}

                          {!nw.isRestDay &&
                            nw.exercises &&
                            nw.exercises.length > 0 && (
                              <div className="flex flex-col gap-3.5">
                                <div className="flex items-center justify-between">
                                  <span className="text-[10px] font-black uppercase tracking-[0.16em] text-muted-foreground">
                                    Ejercicios de hoy ({nw.exercises.length})
                                  </span>
                                  <span className="text-[10px] font-semibold text-muted-foreground">
                                    Toca para ver técnica
                                  </span>
                                </div>
                                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                                  {nw.exercises.map((exercise) => {
                                    const raw = exercise.exercises;
                                    const exDetails = Array.isArray(raw)
                                      ? raw[0]
                                      : raw;
                                    const displayExName = exName(exDetails);
                                    return (
                                      <div
                                        key={exercise.id}
                                        role="button"
                                        tabIndex={exDetails ? 0 : -1}
                                        aria-disabled={!exDetails}
                                        onClick={() =>
                                          exDetails &&
                                          handleExerciseClick(exDetails)
                                        }
                                        onKeyDown={(e) => {
                                          if (!exDetails) return;
                                          if (
                                            e.key === "Enter" ||
                                            e.key === " "
                                          ) {
                                            e.preventDefault();
                                            handleExerciseClick(exDetails);
                                          }
                                        }}
                                        className={cn(
                                          "group relative flex cursor-pointer items-center gap-3 rounded-2xl border border-border/70 bg-background/75 p-3 text-left transition-all hover:border-primary/40 hover:bg-background active:scale-[0.99]",
                                          !exDetails &&
                                            "cursor-default opacity-60",
                                          exDetails &&
                                            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                                        )}
                                      >
                                        {/* Thumbnail / GIF a la izquierda */}
                                        <div className="relative size-14 sm:size-16 shrink-0 overflow-hidden rounded-xl bg-muted border border-border/60">
                                          <ExerciseMedia
                                            src={exDetails?.gif_url}
                                            fallbackSrc={exDetails?.image_url}
                                            alt={displayExName}
                                            variant="thumb"
                                            className="size-full object-cover group-hover:scale-105 transition-transform duration-300"
                                          />
                                        </div>

                                        {/* Datos del ejercicio */}
                                        <div className="flex min-w-0 flex-1 flex-col gap-1">
                                          <div className="flex items-center gap-1.5 min-w-0">
                                            <span className="line-clamp-2 text-xs sm:text-sm font-black capitalize tracking-tight text-foreground group-hover:text-primary transition-colors leading-snug">
                                              {displayExName}
                                            </span>
                                            {exercise.is_overridden && (
                                              <Badge
                                                variant="outline"
                                                className="shrink-0 h-4 px-1.5 text-[9px] font-bold uppercase tracking-wider border-primary/40 bg-primary/10 text-primary rounded-full"
                                              >
                                                Cambiado
                                              </Badge>
                                            )}
                                          </div>
                                          <div className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground tabular-nums whitespace-nowrap">
                                            <span className="text-foreground font-black">{exercise.sets}</span>
                                            <span className="text-[11px] font-medium">series</span>
                                            <span className="text-border">·</span>
                                            <span className="text-foreground font-black whitespace-nowrap">{exercise.reps}</span>
                                            <span className="text-[11px] font-medium">reps</span>
                                          </div>
                                          {exercise.notes?.trim() && (
                                            <p className="line-clamp-1 text-[11px] font-medium text-primary/90">
                                              Nota: {exercise.notes}
                                            </p>
                                          )}
                                        </div>

                                        {/* Acciones compactas */}
                                        <div className="flex shrink-0 items-center gap-1">
                                          {exDetails && routines[0] && (
                                            <button
                                              type="button"
                                              onClick={(e) => {
                                                e.stopPropagation();
                                                setSwapTarget({
                                                  clientRoutineId:
                                                    routines[0].id,
                                                  routineExerciseId: Number(
                                                    exercise.id,
                                                  ),
                                                  exercise: exDetails,
                                                });
                                                setSwapDrawerOpen(true);
                                              }}
                                              className="flex size-8 items-center justify-center rounded-xl text-muted-foreground hover:bg-primary/12 hover:text-primary transition-all"
                                              aria-label={`Cambiar ${displayExName} por alternativa`}
                                              title="Cambiar ejercicio"
                                            >
                                              <RefreshCw className="size-3.5" />
                                            </button>
                                          )}
                                          <div className="flex size-8 items-center justify-center rounded-xl text-muted-foreground/60 group-hover:text-primary group-hover:bg-primary/10 transition-colors">
                                            <Info className="size-4 shrink-0" />
                                          </div>
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>

                                {/* Cobertura Muscular de la Sesión */}
                                <div className="mt-1 rounded-2xl border border-border/60 bg-background/70 p-4">
                                  <p className="mb-3 text-[11px] font-black uppercase tracking-[0.14em] text-muted-foreground">
                                    Qué trabaja esta sesión
                                  </p>
                                  <WeeklyMuscleCoverage
                                    load={computeRoutineMuscleVolume(
                                      nw.exercises.map((item) => {
                                        const exObj = Array.isArray(
                                          item.exercises,
                                        )
                                          ? item.exercises[0]
                                          : item.exercises;
                                        return {
                                          exercise: exObj || {},
                                          sets: Number(item.sets) || 3,
                                        };
                                      }),
                                    )}
                                    showMissed={false}
                                    collapsedRows={5}
                                  />
                                </div>
                              </div>
                            )}
                        </div>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </section>

        <aside className="order-2 flex flex-col gap-5 lg:order-1 lg:col-span-4 lg:sticky lg:top-[calc(96px+1.5rem)] lg:self-start">
          {suggestions.length > 0 ? (
            <Card className="relative overflow-hidden border-border/80 bg-card shadow-md rounded-3xl">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-20 -right-20 size-48 rounded-full bg-[radial-gradient(circle,color-mix(in_oklch,var(--primary)_16%,transparent)_0%,transparent_70%)]"
              />
              <CardHeader className="relative z-10 pb-3 pt-5 px-5">
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-2">
                    <div className="flex size-8 items-center justify-center rounded-xl border border-primary/25 bg-primary/12 text-primary shrink-0">
                      <TrendingUp className="size-4" />
                    </div>
                    <div>
                      <CardTitle className="text-base font-black tracking-tight">
                        Progresión
                      </CardTitle>
                      <CardDescription className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
                        Sugerencias semanales
                      </CardDescription>
                    </div>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="relative z-10 px-5 pb-5 pt-2">
                <div className="flex flex-col gap-2.5">
                  {suggestions.map((suggestion) => (
                    <div
                      key={suggestion.exerciseId}
                      className="group flex flex-col gap-2.5 rounded-2xl border border-border/70 bg-background/75 p-3.5 transition-all hover:border-primary/35 hover:bg-background"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <p className="font-black text-sm capitalize group-hover:text-primary transition-colors">
                          {suggestion.exercise}
                        </p>
                        <Badge className="h-5 rounded-full px-2 text-[9px] font-black uppercase tracking-wider bg-primary/12 text-primary border border-primary/25">
                          Meta
                        </Badge>
                      </div>

                      <div className="grid grid-cols-2 gap-3 items-center">
                        {suggestion.suggestedWeight != null && (
                          <div className="flex flex-col gap-0.5">
                            <span className="text-[9px] font-bold text-muted-foreground uppercase tracking-widest">
                              Carga
                            </span>
                            <span className="text-lg font-black tabular-nums text-foreground">
                              {suggestion.suggestedWeight} kg
                            </span>
                          </div>
                        )}
                        {suggestion.suggestedReps != null && (
                          <div className="flex flex-col gap-0.5">
                            <span className="text-[9px] font-bold text-muted-foreground uppercase tracking-widest">
                              Reps
                            </span>
                            <span className="text-lg font-black tabular-nums text-foreground">
                              {suggestion.suggestedReps}
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="flex items-start gap-2 pt-2.5 border-t border-border/50">
                        <Info className="size-3.5 text-primary/70 mt-0.5 shrink-0" />
                        <p className="text-[11px] font-medium leading-relaxed text-muted-foreground">
                          {suggestion.reason}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card className="overflow-hidden border-border/80 shadow-sm rounded-3xl bg-card">
              <CardHeader className="pb-3 pt-5 px-5">
                <div className="flex items-center gap-2.5">
                  <div className="flex size-8 items-center justify-center rounded-xl border border-primary/25 bg-primary/12 text-primary shrink-0">
                    <TrendingUp className="size-4" />
                  </div>
                  <CardTitle className="text-base font-black tracking-tight">
                    Progresión
                  </CardTitle>
                </div>
              </CardHeader>
              <CardContent className="px-5 pb-5">
                <div className="rounded-2xl bg-background/70 p-4 border border-dashed border-border/70">
                  <p className="text-xs sm:text-sm font-medium text-muted-foreground text-pretty leading-relaxed mb-4">
                    Registra tus entrenamientos para que el sistema calcule tus cargas óptimas semana a semana.
                  </p>
                  <Button
                    asChild
                    variant="secondary"
                    className="w-full font-bold rounded-xl h-10 transition-all active:scale-[0.98]"
                  >
                    <Link href="/client/progress">Ver mis métricas</Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Quick Tip / Motivation Card */}
          <Card className="relative overflow-hidden border-primary/25 shadow-sm rounded-3xl bg-card">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-16 -right-16 size-40 rounded-full bg-[radial-gradient(circle,color-mix(in_oklch,var(--primary)_16%,transparent)_0%,transparent_70%)]"
            />
            <CardContent className="relative z-10 p-5">
              <div className="flex items-center gap-2.5 mb-2.5">
                <div className="size-8 rounded-xl border border-primary/25 bg-primary/12 flex items-center justify-center">
                  <Info className="size-4 text-primary" />
                </div>
                <span className="text-[11px] font-black uppercase tracking-[0.16em] text-primary">
                  Tip de hoy
                </span>
              </div>
              <p className="text-xs sm:text-sm font-medium text-foreground/85 leading-relaxed">
                &ldquo;La consistencia vence al talento cuando el talento no se esfuerza. Sigue tu plan al pie de la letra.&rdquo;
              </p>
            </CardContent>
          </Card>
        </aside>
      </div>

      <ExerciseDetailDrawer
        open={isDrawerOpen}
        onOpenChange={setIsDrawerOpen}
        exercise={selectedExercise}
      />

      {/* Exercise Swap Drawer */}
      {swapTarget && (
        <ExerciseSwapDrawer
          open={swapDrawerOpen}
          onOpenChange={setSwapDrawerOpen}
          clientRoutineId={swapTarget.clientRoutineId}
          originalRoutineExerciseId={swapTarget.routineExerciseId}
          originalExercise={swapTarget.exercise}
          onSwapped={() => {
            setSwapTarget(null);
            void getNextWorkoutDay(routines[0]?.id ?? "").then((nw) =>
              setNextWorkout(nw as Record<string, unknown>),
            );
          }}
        />
      )}

      {/* Schedule Override Dialog */}
      <ScheduleOverrideDialog
        open={scheduleDialogOpen}
        onOpenChange={setScheduleDialogOpen}
        clientRoutineId={scheduleRoutineId}
        trainDays={trainDays}
        onOverrideSet={() => {
          void getNextWorkoutDay(routines[0]?.id ?? "").then((nw) =>
            setNextWorkout(nw as Record<string, unknown>),
          );
        }}
      />
    </>
  );
}

