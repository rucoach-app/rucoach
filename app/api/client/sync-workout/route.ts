import { NextResponse } from "next/server";
import {
  completeWorkoutSession,
  type WorkoutCompletionData,
} from "@/app/actions/workout";

export const dynamic = "force-dynamic";

/**
 * Endpoint REST dedicado para sincronizar sesiones guardadas offline.
 * A diferencia de un Server Action directo, un Route Handler mantiene su URL
 * estable entre despliegues de Next.js, evitando errores de hash cuando un
 * asesorado entrena sin señal durante un deploy.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as WorkoutCompletionData;
    if (!body || typeof body !== "object" || !body.clientId || !Array.isArray(body.sets)) {
      return NextResponse.json(
        { success: false, error: "Payload inválido" },
        { status: 400 },
      );
    }

    const result = await completeWorkoutSession(body);
    if (!result.success) {
      const status =
        result.error?.includes("Sesión no válida") ||
        result.error?.includes("No autorizado")
          ? 401
          : 400;
      return NextResponse.json(result, { status });
    }

    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    console.error("[sync-workout] Error inesperado:", err);
    return NextResponse.json(
      { success: false, error: "Error interno sincronizando entrenamiento" },
      { status: 500 },
    );
  }
}
