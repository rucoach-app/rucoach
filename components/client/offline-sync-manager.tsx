"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { CloudUpload, Dumbbell, RefreshCw, WifiOff } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  getOfflineRoutineSnapshot,
  listPendingWorkouts,
  markPendingWorkoutError,
  OFFLINE_SYNC_EVENT,
  prewarmExerciseMedia,
  removePendingWorkout,
  saveOfflineRoutineSnapshot,
} from "@/lib/offline-db";
import type {
  OfflineRoutineSnapshot,
  PendingWorkoutRecord,
} from "@/lib/offline-workout-types";

const SNAPSHOT_REFRESH_TTL_MS = 10 * 60 * 1000; // 10 min
const LAST_SNAPSHOT_SYNC_KEY = "rucoach:last-offline-snapshot-ms";

/**
 * Gestor global Offline-First para el portal del asesorado:
 * 1. Cuando hay señal, descarga y guarda en IndexedDB la rutina activa + precarga sus GIFs en Cache Storage.
 * 2. Detecta cambios de conectividad (`online` / `offline` / `visibilitychange`) y sincroniza automáticamente
 *    todos los entrenos guardados en la cola local `pending_workouts` vía `/api/client/sync-workout`.
 * 3. Muestra una barrita sutil solo cuando el usuario está sin señal o tiene entrenos pendientes por subir.
 */
export function OfflineSyncManager() {
  const router = useRouter();
  const pathname = usePathname();
  const [isOnline, setIsOnline] = useState(true);
  const [pending, setPending] = useState<PendingWorkoutRecord[]>([]);
  const [hasSnapshot, setHasSnapshot] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const syncLockRef = useRef(false);

  const refreshLocalState = useCallback(async () => {
    const [items, snap] = await Promise.all([
      listPendingWorkouts(),
      getOfflineRoutineSnapshot(),
    ]);
    setPending(items);
    setHasSnapshot(Boolean(snap && snap.routineDays.length > 0));
  }, []);

  const refreshRoutineSnapshot = useCallback(async (force = false) => {
    if (typeof navigator !== "undefined" && navigator.onLine === false) return;

    if (!force) {
      try {
        const lastMs = Number(
          sessionStorage.getItem(LAST_SNAPSHOT_SYNC_KEY) || "0",
        );
        if (Date.now() - lastMs < SNAPSHOT_REFRESH_TTL_MS) {
          return;
        }
      } catch {
        // ignore sessionStorage errors
      }
    }

    try {
      const res = await fetch("/api/client/offline-snapshot", {
        method: "GET",
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        snapshot?: OfflineRoutineSnapshot | null;
      };
      if (!data.snapshot) return;

      await saveOfflineRoutineSnapshot(data.snapshot);
      setHasSnapshot(data.snapshot.routineDays.length > 0);
      try {
        sessionStorage.setItem(LAST_SNAPSHOT_SYNC_KEY, String(Date.now()));
      } catch {
        // ignore
      }

      // Precargar GIFs/imágenes de la rutina activa en segundo plano
      if (data.snapshot.mediaUrls?.length) {
        void prewarmExerciseMedia(data.snapshot.mediaUrls);
      }
    } catch {
      // Silencioso si falla temporalmente la red
    }
  }, []);

  const syncPendingWorkouts = useCallback(
    async (manual = false) => {
      if (syncLockRef.current) return;
      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        if (manual) {
          toast.info("Aún sin señal", {
            description:
              "Tus entrenos siguen a salvo en tu teléfono y se subirán al volver a tener internet.",
          });
        }
        return;
      }

      const items = await listPendingWorkouts();
      if (items.length === 0) {
        setPending([]);
        return;
      }

      syncLockRef.current = true;
      setIsSyncing(true);

      let syncedCount = 0;
      let totalXp = 0;
      let failedCount = 0;

      try {
        for (const item of items) {
          try {
            const res = await fetch("/api/client/sync-workout", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(item.payload),
            });

            if (res.ok) {
              const json = (await res.json()) as {
                success?: boolean;
                stats?: { xpEarned?: number };
              };
              if (json.success) {
                await removePendingWorkout(item.clientSessionId);
                syncedCount++;
                totalXp += Number(json.stats?.xpEarned || 0);
                continue;
              }
            }

            const errJson = (await res.json().catch(() => ({}))) as {
              error?: string;
            };
            await markPendingWorkoutError(
              item.clientSessionId,
              errJson.error || `HTTP ${res.status}`,
            );
            failedCount++;
          } catch (err) {
            await markPendingWorkoutError(
              item.clientSessionId,
              err instanceof Error ? err.message : "Error de red",
            );
            failedCount++;
            break;
          }
        }
      } finally {
        syncLockRef.current = false;
        setIsSyncing(false);
        await refreshLocalState();
      }

      if (syncedCount > 0) {
        const label =
          syncedCount === 1
            ? "¡Entreno offline sincronizado!"
            : `¡${syncedCount} entrenos offline sincronizados!`;
        toast.success(label, {
          description:
            totalXp > 0
              ? `Tu historial, racha y +${totalXp} XP ya están actualizados.`
              : "Tu historial y racha ya están actualizados.",
        });
        void refreshRoutineSnapshot(true);
        router.refresh();
      } else if (manual && failedCount > 0) {
        toast.error("No se pudo sincronizar todavía", {
          description:
            "Reintentaremos automáticamente cuando la conexión esté estable.",
        });
      }
    },
    [refreshLocalState, refreshRoutineSnapshot, router],
  );

  useEffect(() => {
    if (typeof window === "undefined") return;

    setIsOnline(navigator.onLine);
    void refreshLocalState();

    if (navigator.onLine) {
      void syncPendingWorkouts(false);
      void refreshRoutineSnapshot(false);
    }

    const handleOnline = () => {
      setIsOnline(true);
      void syncPendingWorkouts(false);
      void refreshRoutineSnapshot(false);
    };

    const handleOffline = () => {
      setIsOnline(false);
    };

    const handleVisibility = () => {
      if (document.visibilityState === "visible" && navigator.onLine) {
        void syncPendingWorkouts(false);
        void refreshRoutineSnapshot(false);
      }
    };

    const handleQueueChanged = () => {
      void refreshLocalState();
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener(OFFLINE_SYNC_EVENT, handleQueueChanged);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener(OFFLINE_SYNC_EVENT, handleQueueChanged);
    };
  }, [refreshLocalState, refreshRoutineSnapshot, syncPendingWorkouts]);

  const isActiveWorkout = pathname?.startsWith("/client/workout/start");

  // No mostrar nada cuando hay señal y 0 pendientes (cero ruido visual)
  if (isOnline && pending.length === 0) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="z-40 flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-amber-500/25 bg-amber-500/12 px-3 py-2 text-xs text-amber-950 backdrop-blur-md dark:text-amber-100 sm:px-4"
    >
      <div className="flex min-w-0 items-center gap-2">
        {!isOnline ? (
          <WifiOff className="size-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
        ) : (
          <CloudUpload className="size-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
        )}
        <span className="truncate font-medium">
          {!isOnline && pending.length > 0
            ? `Sin señal · ${pending.length} ${pending.length === 1 ? "entreno guardado" : "entrenos guardados"} en tu cel`
            : !isOnline
              ? "Sin señal · Puedes entrenar offline y se sincronizará al volver"
              : `${pending.length} ${pending.length === 1 ? "entreno pendiente" : "entrenos pendientes"} de sincronizar`}
        </span>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        {!isOnline && hasSnapshot && !isActiveWorkout && (
          <Button
            size="sm"
            variant="secondary"
            className="h-7 gap-1.5 rounded-lg bg-amber-500 px-2.5 text-[11px] font-bold text-black hover:bg-amber-400"
            asChild
          >
            <Link href="/offline">
              <Dumbbell className="size-3" />
              Entrenar offline
            </Link>
          </Button>
        )}

        {isOnline && pending.length > 0 && (
          <Button
            size="sm"
            variant="secondary"
            disabled={isSyncing}
            onClick={() => void syncPendingWorkouts(true)}
            className="h-7 gap-1.5 rounded-lg bg-amber-500 px-2.5 text-[11px] font-bold text-black hover:bg-amber-400"
          >
            <RefreshCw
              className={`size-3 ${isSyncing ? "animate-spin" : ""}`}
            />
            {isSyncing ? "Sincronizando..." : "Sincronizar"}
          </Button>
        )}
      </div>
    </div>
  );
}
