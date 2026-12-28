"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ThemeToggle } from "@/components/theme-toggle";
import {
  CheckCircle2,
  CloudUpload,
  Dumbbell,
  Home,
  Play,
  RefreshCw,
  Wifi,
  WifiOff,
} from "lucide-react";
import { toast } from "sonner";
import {
  getCachedMediaCount,
  getOfflineRoutineSnapshot,
  listPendingWorkouts,
  removePendingWorkout,
} from "@/lib/offline-db";
import {
  resolveOfflineRoutineDay,
  type OfflineRoutineSnapshot,
  type PendingWorkoutRecord,
} from "@/lib/offline-workout-types";
import { WorkoutActiveSession } from "@/app/client/workout/start/workout-active-session";

export default function OfflinePage() {
  const router = useRouter();
  const [snapshot, setSnapshot] = useState<OfflineRoutineSnapshot | null>(null);
  const [pendingWorkouts, setPendingWorkouts] = useState<PendingWorkoutRecord[]>(
    [],
  );
  const [cachedMediaCount, setCachedMediaCount] = useState(0);
  const [selectedDayId, setSelectedDayId] = useState<string | null>(null);
  const [activeOfflineWorkout, setActiveOfflineWorkout] = useState(false);
  const [isOnline, setIsOnline] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const loadLocalData = useCallback(async () => {
    const [snap, pending] = await Promise.all([
      getOfflineRoutineSnapshot(),
      listPendingWorkouts(),
    ]);
    setSnapshot(snap);
    setPendingWorkouts(pending);
    if (snap) {
      setSelectedDayId((prev) => prev ?? snap.nextRoutineDayId);
      const mediaCount = await getCachedMediaCount(snap.mediaUrls || []);
      setCachedMediaCount(mediaCount);
    }
    setLoaded(true);
  }, []);

  const trySyncNow = useCallback(async () => {
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      toast.info("Aún sin conexión", {
        description:
          "Cuando recuperes señal tus entrenos se sincronizarán solos.",
      });
      return;
    }

    const items = await listPendingWorkouts();
    if (items.length === 0) {
      router.push("/client/dashboard");
      return;
    }

    setIsSyncing(true);
    let synced = 0;
    try {
      for (const item of items) {
        const res = await fetch("/api/client/sync-workout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(item.payload),
        });
        if (res.ok) {
          const json = (await res.json()) as { success?: boolean };
          if (json.success) {
            await removePendingWorkout(item.clientSessionId);
            synced++;
          }
        }
      }
      await loadLocalData();
      if (synced > 0) {
        toast.success(
          synced === 1
            ? "¡Entreno sincronizado con éxito!"
            : `¡${synced} entrenos sincronizados!`,
        );
        router.push("/client/dashboard");
      } else {
        toast.error("No se pudo sincronizar todavía. Intenta en unos segundos.");
      }
    } catch {
      toast.error("Sin conexión estable para sincronizar.");
    } finally {
      setIsSyncing(false);
    }
  }, [loadLocalData, router]);

  useEffect(() => {
    setIsOnline(typeof navigator !== "undefined" ? navigator.onLine : false);
    void loadLocalData();

    const onOnline = () => {
      setIsOnline(true);
    };
    const onOffline = () => {
      setIsOnline(false);
    };
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, [loadLocalData]);

  const selectedDay = useMemo(
    () => resolveOfflineRoutineDay(snapshot, selectedDayId),
    [snapshot, selectedDayId],
  );

  // Modo entrenamiento activo 100% offline usando la misma experiencia de WorkoutActiveSession
  if (activeOfflineWorkout && snapshot && selectedDay) {
    return (
      <div className="min-h-dvh bg-background text-foreground">
        <div className="sticky top-0 z-50 flex items-center justify-between gap-2 border-b border-amber-500/25 bg-amber-500/12 px-3 py-1.5 text-[11px] font-semibold text-amber-950 backdrop-blur-md dark:text-amber-100">
          <span className="flex items-center gap-1.5">
            <WifiOff className="size-3.5 text-amber-500" />
            Modo Offline · Tu entreno se guardará en tu teléfono
          </span>
          <button
            type="button"
            onClick={() => setActiveOfflineWorkout(false)}
            className="rounded-md border border-amber-500/30 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider hover:bg-amber-500/20"
          >
            Cambiar día
          </button>
        </div>

        <WorkoutActiveSession
          clientId={snapshot.clientId}
          clientRoutineId={snapshot.clientRoutineId}
          routineDay={selectedDay}
          routineName={snapshot.routineName}
          previousByExercise={snapshot.previousByExercise || {}}
          personalRecords={snapshot.personalRecords || []}
          preferredWeightUnit={snapshot.preferredWeightUnit || "kg"}
          isOfflineMode
          onOfflineSaved={() => {
            setActiveOfflineWorkout(false);
            void loadLocalData();
          }}
        />
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-background text-foreground flex flex-col">
      <header className="safe-area-header-pt safe-area-x border-b border-border/50 bg-background/85 backdrop-blur-md sticky top-0 z-50">
        <div className="container max-w-4xl mx-auto h-14 sm:h-16 flex items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-3">
            <div className="size-9 rounded-lg overflow-hidden bg-black flex items-center justify-center shrink-0 border border-border/40">
              <Image
                src="/android-chrome-512x512.png"
                alt="Logo RU Coach"
                width={36}
                height={36}
                className="size-full object-contain"
              />
            </div>
            <div className="flex flex-col leading-none">
              <span className="font-black tracking-tighter uppercase text-lg">
                RU Coach
              </span>
              <span className="text-[10px] uppercase tracking-widest text-muted-foreground font-medium mt-0.5">
                Modo Offline
              </span>
            </div>
          </Link>
          <ThemeToggle />
        </div>
      </header>

      <main
        id="main-content"
        role="main"
        className="flex-1 flex items-center justify-center px-4 py-6 sm:p-6 safe-area-inset-bottom"
        tabIndex={-1}
      >
        <div className="w-full max-w-md space-y-4">
          {loaded && snapshot && selectedDay ? (
            <Card className="w-full rounded-2xl border-border/60 bg-card/90 backdrop-blur-xl shadow-2xl">
              <CardHeader className="pb-3 pt-6 px-5 sm:px-6 text-center">
                <div className="mx-auto size-16 rounded-full bg-amber-500/12 flex items-center justify-center mb-3 ring-1 ring-amber-500/25">
                  {isOnline ? (
                    <Wifi className="size-8 text-emerald-500" />
                  ) : (
                    <WifiOff className="size-8 text-amber-500" />
                  )}
                </div>
                <CardTitle className="text-xl sm:text-2xl font-black uppercase tracking-tight">
                  {isOnline ? "Conexión Recuperada" : "Entrena Sin Señal"}
                </CardTitle>
                <CardDescription className="text-sm font-medium">
                  Tu rutina{" "}
                  <span className="text-foreground font-bold">
                    {snapshot.routineName}
                  </span>{" "}
                  está lista en tu teléfono. Registra tu entreno normal y se
                  subirá solo al volver a tener internet.
                </CardDescription>
                {cachedMediaCount > 0 && (
                  <div className="pt-2 flex justify-center">
                    <Badge
                      variant="secondary"
                      className="gap-1.5 rounded-full bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25 text-[11px]"
                    >
                      <CheckCircle2 className="size-3.5" />
                      {cachedMediaCount} GIFs guardados en tu cel
                    </Badge>
                  </div>
                )}
              </CardHeader>

              <CardContent className="space-y-4 px-5 pb-6 sm:px-6">
                {snapshot.routineDays.length > 1 && (
                  <div className="space-y-2">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                      Elige el día a entrenar
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {snapshot.routineDays.map((day) => {
                        const isSelected = day.id === selectedDay.id;
                        const isNext = day.id === snapshot.nextRoutineDayId;
                        return (
                          <button
                            key={day.id}
                            type="button"
                            onClick={() => setSelectedDayId(day.id)}
                            className={`rounded-xl border px-3 py-2 text-xs font-bold transition-all ${
                              isSelected
                                ? "border-primary bg-primary text-primary-foreground shadow-sm"
                                : "border-border/60 bg-muted/40 text-foreground hover:bg-muted"
                            }`}
                          >
                            {day.day_name || `Día ${day.day_number}`}
                            {isNext ? " · Hoy" : ""}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="rounded-xl border border-border/60 bg-muted/30 p-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                      Día seleccionado
                    </p>
                    <p className="truncate text-sm font-black text-foreground">
                      {selectedDay.day_name || `Día ${selectedDay.day_number}`}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {selectedDay.routine_exercises?.length || 0} ejercicios
                      listos
                    </p>
                  </div>
                  <Dumbbell className="size-5 shrink-0 text-primary" />
                </div>

                <Button
                  onClick={() => setActiveOfflineWorkout(true)}
                  className="w-full gap-2 h-12 text-sm font-black uppercase tracking-tight rounded-xl"
                >
                  <Play className="size-4 fill-current" />
                  Iniciar entrenamiento offline
                </Button>

                {pendingWorkouts.length > 0 && (
                  <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-xs font-bold text-amber-700 dark:text-amber-300">
                        <CloudUpload className="size-4" />
                        {pendingWorkouts.length}{" "}
                        {pendingWorkouts.length === 1
                          ? "entreno pendiente de subir"
                          : "entrenos pendientes de subir"}
                      </span>
                    </div>
                    <ul className="space-y-1 text-xs text-muted-foreground">
                      {pendingWorkouts.map((pw) => (
                        <li
                          key={pw.clientSessionId}
                          className="flex items-center justify-between gap-2"
                        >
                          <span className="truncate font-medium text-foreground">
                            {pw.dayName}
                          </span>
                          <span className="shrink-0 tabular-nums">
                            {pw.setsCount} series · {Math.round(pw.totalVolumeKg)} kg
                          </span>
                        </li>
                      ))}
                    </ul>
                    {isOnline && (
                      <Button
                        size="sm"
                        onClick={() => void trySyncNow()}
                        disabled={isSyncing}
                        className="w-full gap-1.5 rounded-lg h-9 text-xs font-bold"
                      >
                        <RefreshCw
                          className={`size-3.5 ${isSyncing ? "animate-spin" : ""}`}
                        />
                        {isSyncing
                          ? "Sincronizando..."
                          : "Sincronizar ahora e ir al inicio"}
                      </Button>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <Button
                    onClick={() => window.location.reload()}
                    variant="outline"
                    className="gap-1.5 h-10 text-xs font-bold rounded-xl"
                  >
                    <RefreshCw className="size-3.5" />
                    Reintentar
                  </Button>
                  <Button
                    variant="outline"
                    className="gap-1.5 h-10 text-xs font-semibold rounded-xl"
                    asChild
                  >
                    <Link href="/client/dashboard">
                      <Home className="size-3.5" />
                      Ir al inicio
                    </Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card className="w-full text-center rounded-2xl border-border/60 bg-card/85 backdrop-blur-xl shadow-2xl">
              <CardHeader className="pb-4 pt-6 px-5 sm:px-6">
                <div className="mx-auto size-18 sm:size-20 rounded-full bg-amber-500/10 flex items-center justify-center mb-5 ring-1 ring-amber-500/20">
                  <WifiOff className="size-9 sm:size-10 text-amber-500" />
                </div>
                <CardTitle className="text-2xl sm:text-3xl font-black uppercase tracking-tight">
                  Sin Conexión
                </CardTitle>
                <CardDescription className="text-sm sm:text-base font-medium">
                  No pudimos conectar con{" "}
                  <span className="text-foreground font-bold">RU Coach</span>.
                  Abre la app una vez con señal para guardar tu rutina y GIFs
                  en tu teléfono y poder entrenar offline.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 px-5 pb-6 sm:px-6">
                <Button
                  onClick={() => window.location.reload()}
                  className="w-full gap-2 h-12 text-sm font-bold uppercase tracking-tight rounded-xl"
                >
                  <RefreshCw className="size-4" />
                  Reintentar conexión
                </Button>
                <Button
                  variant="outline"
                  className="w-full gap-2 h-12 text-sm font-semibold rounded-xl border-border/60 hover:bg-muted transition-all"
                  asChild
                >
                  <Link href="/">
                    <Home className="size-4" />
                    Volver al inicio
                  </Link>
                </Button>
              </CardContent>
            </Card>
          )}
        </div>
      </main>
    </div>
  );
}
