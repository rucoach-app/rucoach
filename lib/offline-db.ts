"use client";

import {
  computeNextOfflineDayId,
  type OfflineRoutineSnapshot,
  type PendingWorkoutRecord,
} from "@/lib/offline-workout-types";

const DB_NAME = "rucoach-offline-v1";
const DB_VERSION = 1;
const SNAPSHOT_STORE = "snapshots";
const PENDING_STORE = "pending_workouts";
const ACTIVE_SNAPSHOT_KEY = "active-routine";
/** Mismo nombre de caché que `app/sw.ts` usa para media de ejercicios (R2 / GIFs). */
export const EXERCISE_MEDIA_CACHE_NAME = "r2-exercise-media";

export const OFFLINE_SYNC_EVENT = "rucoach:offline-queue-changed";

function notifyQueueChanged() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(OFFLINE_SYNC_EVENT));
  }
}

function openOfflineDb(): Promise<IDBDatabase | null> {
  if (typeof window === "undefined" || !("indexedDB" in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(SNAPSHOT_STORE)) {
          db.createObjectStore(SNAPSHOT_STORE, { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains(PENDING_STORE)) {
          const store = db.createObjectStore(PENDING_STORE, {
            keyPath: "clientSessionId",
          });
          store.createIndex("queuedAt", "queuedAt", { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveOfflineRoutineSnapshot(
  snapshot: OfflineRoutineSnapshot,
): Promise<boolean> {
  const db = await openOfflineDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(SNAPSHOT_STORE, "readwrite");
      tx.objectStore(SNAPSHOT_STORE).put({
        id: ACTIVE_SNAPSHOT_KEY,
        ...snapshot,
      });
      tx.oncomplete = () => {
        db.close();
        notifyQueueChanged();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
    } catch {
      db.close();
      resolve(false);
    }
  });
}

export async function getOfflineRoutineSnapshot(): Promise<OfflineRoutineSnapshot | null> {
  const db = await openOfflineDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(SNAPSHOT_STORE, "readonly");
      const req = tx.objectStore(SNAPSHOT_STORE).get(ACTIVE_SNAPSHOT_KEY);
      req.onsuccess = () => {
        const raw = req.result as (OfflineRoutineSnapshot & { id?: string }) | undefined;
        db.close();
        if (!raw) {
          resolve(null);
          return;
        }
        const { id: _ignored, ...rest } = raw;
        void _ignored;
        resolve(rest as OfflineRoutineSnapshot);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

export async function advanceOfflineSnapshotNextDay(
  completedDayId: string,
): Promise<void> {
  const snapshot = await getOfflineRoutineSnapshot();
  if (!snapshot) return;
  const nextId = computeNextOfflineDayId(snapshot.routineDays, completedDayId);
  if (!nextId) return;
  await saveOfflineRoutineSnapshot({
    ...snapshot,
    nextRoutineDayId: nextId,
  });
}

export async function enqueuePendingWorkout(
  record: PendingWorkoutRecord,
): Promise<boolean> {
  const db = await openOfflineDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(PENDING_STORE, "readwrite");
      tx.objectStore(PENDING_STORE).put(record);
      tx.oncomplete = () => {
        db.close();
        notifyQueueChanged();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
    } catch {
      db.close();
      resolve(false);
    }
  });
}

export async function listPendingWorkouts(): Promise<PendingWorkoutRecord[]> {
  const db = await openOfflineDb();
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(PENDING_STORE, "readonly");
      const req = tx.objectStore(PENDING_STORE).getAll();
      req.onsuccess = () => {
        const items = (req.result as PendingWorkoutRecord[]) || [];
        db.close();
        items.sort((a, b) => a.queuedAt.localeCompare(b.queuedAt));
        resolve(items);
      };
      req.onerror = () => {
        db.close();
        resolve([]);
      };
    } catch {
      db.close();
      resolve([]);
    }
  });
}

export async function removePendingWorkout(
  clientSessionId: string,
): Promise<boolean> {
  const db = await openOfflineDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(PENDING_STORE, "readwrite");
      tx.objectStore(PENDING_STORE).delete(clientSessionId);
      tx.oncomplete = () => {
        db.close();
        notifyQueueChanged();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
    } catch {
      db.close();
      resolve(false);
    }
  });
}

export async function markPendingWorkoutError(
  clientSessionId: string,
  errorMessage: string,
): Promise<void> {
  const db = await openOfflineDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(PENDING_STORE, "readwrite");
      const store = tx.objectStore(PENDING_STORE);
      const getReq = store.get(clientSessionId);
      getReq.onsuccess = () => {
        const existing = getReq.result as PendingWorkoutRecord | undefined;
        if (existing) {
          store.put({
            ...existing,
            retryCount: (existing.retryCount || 0) + 1,
            lastError: errorMessage,
          });
        }
      };
      tx.oncomplete = () => {
        db.close();
        notifyQueueChanged();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

/**
 * Precarga los GIFs / imágenes de la rutina activa en la caché `r2-exercise-media`
 * (la misma que intercepta el Service Worker `app/sw.ts` con estrategia CacheFirst),
 * para que los ejercicios se vean fluidos incluso con 0 barras de señal en el gimnasio.
 */
export async function prewarmExerciseMedia(
  urls: string[],
  onProgress?: (cached: number, total: number) => void,
): Promise<{ cached: number; total: number }> {
  const uniqueUrls = [...new Set(urls.filter((u) => typeof u === "string" && u.trim().length > 0))];
  const total = uniqueUrls.length;
  if (total === 0 || typeof window === "undefined" || !("caches" in window)) {
    return { cached: 0, total };
  }

  let cached = 0;
  try {
    const cache = await window.caches.open(EXERCISE_MEDIA_CACHE_NAME);

    // Lotes pequeños de 3 para no saturar red ni bloquear la UI en móvil
    const BATCH_SIZE = 3;
    for (let i = 0; i < uniqueUrls.length; i += BATCH_SIZE) {
      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        break;
      }
      const batch = uniqueUrls.slice(i, i + BATCH_SIZE);
      await Promise.all(
        batch.map(async (url) => {
          try {
            const existing = await cache.match(url);
            if (existing) {
              cached++;
              return;
            }
            const isSameOrigin = url.startsWith("/") || url.startsWith(window.location.origin);
            const req = new Request(url, {
              mode: isSameOrigin ? "same-origin" : "no-cors",
              credentials: "omit",
            });
            const res = await fetch(req);
            if (res.ok || res.type === "opaque") {
              await cache.put(url, res.clone());
              cached++;
            }
          } catch {
            // Silencioso: no interrumpir la precarga si falla un recurso aislado
          }
        }),
      );
      onProgress?.(cached, total);
    }
  } catch {
    // Ignorar errores de Cache API (p. ej. modo incógnito estricto)
  }

  return { cached, total };
}

export async function getCachedMediaCount(urls: string[]): Promise<number> {
  if (!urls.length || typeof window === "undefined" || !("caches" in window)) {
    return 0;
  }
  try {
    const cache = await window.caches.open(EXERCISE_MEDIA_CACHE_NAME);
    const matches = await Promise.all(urls.map((url) => cache.match(url)));
    return matches.filter(Boolean).length;
  } catch {
    return 0;
  }
}
