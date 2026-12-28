import { NextResponse } from "next/server";
import { getAuthUser, getCurrentClientRecord } from "@/lib/auth-utils";
import { createClient } from "@/lib/supabase/server";
import {
  getNextRoutineDayIndex,
  isTrainableRoutineDay,
  sortRoutineDaysByDayNumber,
} from "@/lib/next-routine-day";
import type { PersonalRecord, RoutineDay, RoutineExercise } from "@/lib/types";
import { normalizeWeightUnit, type PreviousExerciseLoad } from "@/lib/weight-units";

export const dynamic = "force-dynamic";

type ExerciseWithMedia = {
  gif_url?: string | null;
  image_url?: string | null;
  thumbnail_url?: string | null;
  video_url?: string | null;
  [key: string]: unknown;
};

type SnapshotRoutineDay = RoutineDay & {
  routine_exercises: (RoutineExercise & {
    exercises: ExerciseWithMedia | null;
    is_overridden?: boolean;
    override_reason?: string | null;
  })[];
};

export async function GET() {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  const [supabase, client] = await Promise.all([
    createClient(),
    getCurrentClientRecord(user.id),
  ]);

  if (!client) {
    return NextResponse.json({ snapshot: null }, { status: 200 });
  }

  const [crRes, lastSessionRes, prsRes, profilePrefRes] = await Promise.all([
    supabase
      .from("client_routines")
      .select(
        `
        id,
        current_week,
        override_next_day_id,
        routine_id,
        routines (
          *,
          routine_days (
            *,
            routine_exercises (
              *,
              exercises (*)
            )
          )
        )
      `,
      )
      .eq("client_id", client.id)
      .eq("is_active", true)
      .limit(1)
      .maybeSingle(),
    supabase
      .from("workout_sessions")
      .select("id, routine_day_id")
      .eq("client_id", client.id)
      .eq("status", "completed")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase.from("personal_records").select("*").eq("client_id", client.id),
    supabase
      .from("profiles")
      .select("preferred_weight_unit")
      .eq("id", user.id)
      .maybeSingle(),
  ]);

  const preferredWeightUnit = normalizeWeightUnit(
    profilePrefRes.data?.preferred_weight_unit,
  );
  const activeLink = crRes.data;
  const rawRoutine = Array.isArray(activeLink?.routines)
    ? activeLink?.routines[0]
    : activeLink?.routines;

  let routine: {
    id?: string;
    name?: string;
    duration_weeks?: number | null;
    routine_days?: SnapshotRoutineDay[];
  } | null = (rawRoutine as typeof routine) ?? null;

  if (!routine) {
    const routineId = client.assigned_routine_id || activeLink?.routine_id;
    if (!routineId) {
      return NextResponse.json({ snapshot: null }, { status: 200 });
    }
    const { data: fallbackRoutine } = await supabase
      .from("routines")
      .select(
        `
        *,
        routine_days (
          *,
          routine_exercises (
            *,
            exercises (*)
          )
        )
      `,
      )
      .eq("id", routineId)
      .maybeSingle();
    routine = (fallbackRoutine as typeof routine) ?? null;
  }

  if (!routine) {
    return NextResponse.json({ snapshot: null }, { status: 200 });
  }

  const sortedDays = sortRoutineDaysByDayNumber(
    (routine.routine_days || []) as SnapshotRoutineDay[],
  );
  const trainableDays = sortedDays.filter((d) => isTrainableRoutineDay(d));

  if (trainableDays.length === 0) {
    return NextResponse.json({ snapshot: null }, { status: 200 });
  }

  // Sort exercises inside each day and apply client overrides if present
  const { applyExerciseOverrides } = await import(
    "@/app/actions/routine-overrides"
  );

  const hydratedDays: SnapshotRoutineDay[] = await Promise.all(
    trainableDays.map(async (day) => {
      const sortedExercises = [...(day.routine_exercises || [])].sort(
        (a, b) => (a.order_index ?? 0) - (b.order_index ?? 0),
      );
      const finalExercises =
        activeLink?.id && sortedExercises.length > 0
          ? ((await applyExerciseOverrides(
              activeLink.id,
              sortedExercises,
              supabase,
            )) as SnapshotRoutineDay["routine_exercises"])
          : sortedExercises;
      return {
        ...day,
        routine_exercises: finalExercises,
      };
    }),
  );

  const lastSession = lastSessionRes.data;
  const overrideDayId = (
    activeLink as { override_next_day_id?: string | null } | null
  )?.override_next_day_id;
  const overrideDayMatch = overrideDayId
    ? hydratedDays.find((d) => d.id === overrideDayId)
    : undefined;
  const nextIndex = getNextRoutineDayIndex(
    sortedDays,
    lastSession?.routine_day_id,
  );
  const nextDayFromOrder =
    nextIndex !== null ? sortedDays[nextIndex] : hydratedDays[0];
  const nextRoutineDayId =
    overrideDayMatch?.id ?? nextDayFromOrder?.id ?? hydratedDays[0].id;

  // Gather all unique exercise IDs & media URLs across all days of the active routine
  const allExerciseIds = new Set<string>();
  const mediaUrlSet = new Set<string>();

  for (const day of hydratedDays) {
    for (const re of day.routine_exercises || []) {
      if (re.exercise_id) allExerciseIds.add(re.exercise_id);
      const ex = re.exercises;
      if (ex) {
        for (const candidate of [ex.gif_url, ex.image_url, ex.thumbnail_url]) {
          if (typeof candidate === "string" && candidate.trim().length > 0) {
            mediaUrlSet.add(candidate.trim());
          }
        }
      }
    }
  }

  const previousByExercise: Record<string, PreviousExerciseLoad> = {};
  const targetExerciseIds = [...allExerciseIds];

  if (targetExerciseIds.length > 0) {
    const { data: rawLogs } = await supabase
      .from("exercise_logs")
      .select(
        "exercise_id, weight_kg, input_unit, input_weight, reps, set_number, workout_session_id, created_at, workout_sessions!inner(client_id, status)",
      )
      .eq("workout_sessions.client_id", client.id)
      .eq("workout_sessions.status", "completed")
      .in("exercise_id", targetExerciseIds)
      .order("created_at", { ascending: false })
      .limit(400);

    const latestSessionByExercise = new Map<string, string>();
    const best = new Map<
      string,
      {
        weight_kg: number;
        reps: number;
        set_number: number;
        input_unit: "kg" | "lb";
        input_weight: number | null;
      }
    >();

    for (const row of rawLogs || []) {
      const eid = row.exercise_id as string;
      const sid = row.workout_session_id as string;
      if (!eid || !sid) continue;

      let latestSid = latestSessionByExercise.get(eid);
      if (!latestSid) {
        latestSessionByExercise.set(eid, sid);
        latestSid = sid;
      }
      if (sid !== latestSid) continue;

      const setNum = Number(row.set_number) || 0;
      const existing = best.get(eid);
      if (!existing || setNum > existing.set_number) {
        best.set(eid, {
          weight_kg: Number(row.weight_kg) || 0,
          reps: Number(row.reps) || 0,
          set_number: setNum,
          input_unit: normalizeWeightUnit(
            (row as { input_unit?: string | null }).input_unit,
          ),
          input_weight:
            (row as { input_weight?: number | null }).input_weight != null
              ? Number((row as { input_weight?: number | null }).input_weight)
              : null,
        });
      }
    }

    for (const [eid, entry] of best.entries()) {
      previousByExercise[eid] = {
        weight_kg: entry.weight_kg,
        reps: entry.reps,
        input_unit: entry.input_unit,
        input_weight: entry.input_weight,
      };
    }
  }

  return NextResponse.json(
    {
      snapshot: {
        version: 1,
        clientId: client.id,
        clientRoutineId: activeLink?.id ?? null,
        routineName: routine.name || "Mi Rutina",
        preferredWeightUnit,
        nextRoutineDayId,
        routineDays: hydratedDays,
        previousByExercise,
        personalRecords: (prsRes.data || []) as PersonalRecord[],
        mediaUrls: [...mediaUrlSet],
        syncedAt: new Date().toISOString(),
      },
    },
    {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    },
  );
}
