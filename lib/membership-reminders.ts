export const REMINDER_DAYS_BEFORE = [7, 3, 1] as const;
export type ReminderDaysBefore = (typeof REMINDER_DAYS_BEFORE)[number];

function getLocalYmdParts(date: Date, timeZone: string) {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(date);
    const y = Number(parts.find((p) => p.type === "year")?.value ?? "1970");
    const m = Number(parts.find((p) => p.type === "month")?.value ?? "1");
    const d = Number(parts.find((p) => p.type === "day")?.value ?? "1");
    return { y, m, d };
  } catch {
    return {
      y: date.getUTCFullYear(),
      m: date.getUTCMonth() + 1,
      d: date.getUTCDate(),
    };
  }
}

/**
 * Calcula los días calendario exactos restantes hasta `membershipEnd` (YYYY-MM-DD)
 * usando la zona horaria del gimnasio (evita desfasajes de horas UTC).
 * Ejemplo: si hoy es 10 de dic y membership_end es 17 de dic -> 7.
 */
export function computeDaysUntilMembershipEnd(
  membershipEnd: string | null | undefined,
  timeZone: string = "America/Mexico_City",
  now: Date = new Date(),
): number | null {
  if (!membershipEnd) return null;
  const datePart = membershipEnd.slice(0, 10);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(datePart);
  if (!match) return null;

  const endY = Number(match[1]);
  const endM = Number(match[2]);
  const endD = Number(match[3]);
  const endUtcDay = Math.floor(Date.UTC(endY, endM - 1, endD) / 86_400_000);

  const { y, m, d } = getLocalYmdParts(now, timeZone);
  const todayUtcDay = Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);

  return endUtcDay - todayUtcDay;
}

export function matchReminderMilestone(
  daysLeft: number | null,
): ReminderDaysBefore | null {
  if (daysLeft === 7 || daysLeft === 3 || daysLeft === 1) {
    return daysLeft;
  }
  return null;
}

export function formatMembershipEndEs(membershipEnd: string): string {
  const datePart = membershipEnd.slice(0, 10);
  const d = new Date(`${datePart}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return datePart;
  return d.toLocaleDateString("es-MX", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function buildClientReminderCopy(params: {
  daysBefore: ReminderDaysBefore;
  clientName: string;
  membershipEnd: string;
  gymName?: string;
}) {
  const firstName =
    params.clientName.trim().split(/\s+/).filter(Boolean)[0] || "Atleta";
  const dateLabel = formatMembershipEndEs(params.membershipEnd);
  const gym = params.gymName?.trim() || "RU Coach";

  if (params.daysBefore === 1) {
    return {
      pushTitle: "⏳ Tu membresía vence mañana",
      pushBody: `${firstName}, tu plan vence mañana (${dateLabel}). Coordina tu renovación con tu coach para no perder acceso.`,
      emailSubject: `⏳ Tu membresía en ${gym} vence mañana`,
      chatMessage: `¡Hola ${firstName}! ⏳ Te recordamos que tu membresía vence mañana (${dateLabel}). Escríbeme aquí para renovar y mantener tu acceso y progreso sin interrupciones. 💪`,
    };
  }

  if (params.daysBefore === 3) {
    return {
      pushTitle: "📅 Tu membresía vence en 3 días",
      pushBody: `${firstName}, tu plan en ${gym} vence el ${dateLabel}. Renueva a tiempo para seguir entrenando sin pausas.`,
      emailSubject: `📅 Tu membresía en ${gym} vence en 3 días`,
      chatMessage: `¡Hola ${firstName}! 📅 Tu membresía vence en 3 días (${dateLabel}). Si gustas ir coordinando tu renovación, respóndeme por aquí. 💪`,
    };
  }

  return {
    pushTitle: "🔔 Tu membresía vence en 7 días",
    pushBody: `${firstName}, te avisamos con tiempo: tu plan en ${gym} vence el ${dateLabel}.`,
    emailSubject: `🔔 Tu membresía en ${gym} vence en 7 días`,
    chatMessage: `¡Hola ${firstName}! 🔔 Solo para avisarte con tiempo: tu membresía vence en 7 días (${dateLabel}). Cuando quieras renovar me avisas por aquí. 🙌`,
  };
}

export function buildCoachReminderCopy(params: {
  daysBefore: ReminderDaysBefore;
  clients: { id: string; fullName: string }[];
}) {
  const count = params.clients.length;
  const dayLabel =
    params.daysBefore === 1 ? "mañana" : `en ${params.daysBefore} días`;

  if (count === 1) {
    const c = params.clients[0];
    return {
      title: `💳 Membresía vence ${dayLabel}`,
      body: `${c.fullName} vence ${dayLabel}. Toca para registrar renovación.`,
      url: `/admin/payments/new?clientId=${c.id}`,
    };
  }

  const previewNames = params.clients
    .slice(0, 3)
    .map((c) => c.fullName.split(/\s+/)[0])
    .join(", ");
  const extra = count > 3 ? ` y ${count - 3} más` : "";

  return {
    title: `💳 ${count} membresías vencen ${dayLabel}`,
    body: `${previewNames}${extra}. Toca para revisar renovaciones en Pagos.`,
    url: "/admin/payments",
  };
}
