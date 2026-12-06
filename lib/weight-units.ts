export type WeightUnit = "kg" | "lb";

export const KG_PER_LB = 0.45359237;
export const LB_PER_KG = 1 / KG_PER_LB; // 2.2046226218487757
export const MAX_WEIGHT_KG = 1500;
export const MAX_WEIGHT_LB = 3307;

export function normalizeWeightUnit(raw: unknown): WeightUnit {
  return raw === "lb" ? "lb" : "kg";
}

export function getWeightStep(unit: WeightUnit): number {
  return unit === "lb" ? 2.5 : 1;
}

/**
 * Normaliza un texto de peso (acepta punto o coma decimal, recorta espacios).
 * Devuelve `null` si está vacío o no representa un número finito válido.
 */
export function parseWeightInput(raw: string): number | null {
  const cleaned = raw.trim().replace(",", ".");
  if (cleaned === "" || cleaned === "." || cleaned === "-") return null;
  if (!/^\d*\.?\d*$/.test(cleaned)) return null;
  const parsed = Number.parseFloat(cleaned);
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  return Math.round(parsed * 100) / 100;
}

/**
 * Normaliza un texto de repeticiones (solo enteros positivos).
 * Devuelve `null` si está vacío o no es un entero válido.
 */
export function parseRepsInput(raw: string): number | null {
  const cleaned = raw.trim();
  if (cleaned === "") return null;
  if (!/^\d+$/.test(cleaned)) return null;
  const parsed = Number.parseInt(cleaned, 10);
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  return Math.min(500, parsed);
}

export function clampWeightForUnit(value: number, unit: WeightUnit): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  const max = unit === "lb" ? MAX_WEIGHT_LB : MAX_WEIGHT_KG;
  const clamped = Math.min(max, value);
  return Math.round(clamped * 100) / 100;
}

/**
 * Convierte un valor en la unidad indicada a kilogramos canónicos (2 decimales).
 */
export function toCanonicalKg(value: number, unit: WeightUnit): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  const kg = unit === "lb" ? value * KG_PER_LB : value;
  return Math.min(MAX_WEIGHT_KG, Math.round(kg * 100) / 100);
}

/**
 * Convierte kilogramos canónicos a la unidad destino para mostrar o editar (1 decimal limpio).
 */
export function fromCanonicalKg(kg: number, unit: WeightUnit): number {
  if (!Number.isFinite(kg) || kg <= 0) return 0;
  if (unit === "kg") return Math.round(kg * 100) / 100;
  return Math.min(MAX_WEIGHT_LB, Math.round(kg * LB_PER_KG * 10) / 10);
}

/**
 * Formatea un peso eliminando ceros decimales innecesarios (ej. 45.0 -> "45", 45.40 -> "45.4").
 */
export function formatWeightNumber(value: number, maxDecimals = 1): string {
  if (!Number.isFinite(value) || value <= 0) return "0";
  const factor = 10 ** maxDecimals;
  const rounded = Math.round(value * factor) / factor;
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
}

export interface PreviousExerciseLoad {
  weight_kg: number;
  reps: number;
  input_unit?: WeightUnit | null;
  input_weight?: number | null;
}

export interface PreviousMetaDisplay {
  primary: string;
  equivalent: string | null;
}

/**
 * Construye las etiquetas de "Meta anterior" respetando:
 * 1) Si el último registro fue en `lb`, muestra primero lo que levantó en lb y abajo la equivalencia en kg.
 * 2) Si fue en `kg` y el usuario cambió el selector a `lb` (cambió de gym), muestra la equivalencia en lb y abajo el original en kg.
 * 3) Si fue en `kg` y está en `kg`, muestra solo el valor en kg limpio.
 */
export function formatPreviousMeta(
  prev: PreviousExerciseLoad | undefined,
  prFallback: { weight_kg: number; reps: number } | undefined,
  activeUnit: WeightUnit,
): PreviousMetaDisplay {
  if (prev && prev.weight_kg > 0) {
    const loggedUnit = normalizeWeightUnit(prev.input_unit);
    const loggedWeight =
      loggedUnit === "lb"
        ? prev.input_weight != null && prev.input_weight > 0
          ? prev.input_weight
          : fromCanonicalKg(prev.weight_kg, "lb")
        : prev.weight_kg;

    if (loggedUnit === "lb") {
      return {
        primary: `${formatWeightNumber(loggedWeight)} lb × ${prev.reps}`,
        equivalent: `≈ ${formatWeightNumber(prev.weight_kg)} kg`,
      };
    }

    if (activeUnit === "lb") {
      const asLb = fromCanonicalKg(prev.weight_kg, "lb");
      return {
        primary: `${formatWeightNumber(asLb)} lb × ${prev.reps}`,
        equivalent: `(${formatWeightNumber(prev.weight_kg)} kg)`,
      };
    }

    return {
      primary: `${formatWeightNumber(prev.weight_kg)} kg × ${prev.reps}`,
      equivalent: null,
    };
  }

  if (prFallback && prFallback.weight_kg > 0) {
    if (activeUnit === "lb") {
      const asLb = fromCanonicalKg(prFallback.weight_kg, "lb");
      return {
        primary: `PR: ${formatWeightNumber(asLb)} lb × ${prFallback.reps}`,
        equivalent: `(${formatWeightNumber(prFallback.weight_kg)} kg)`,
      };
    }
    return {
      primary: `PR: ${formatWeightNumber(prFallback.weight_kg)} kg × ${prFallback.reps}`,
      equivalent: null,
    };
  }

  return { primary: "—", equivalent: null };
}
