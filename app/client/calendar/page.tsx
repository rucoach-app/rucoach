import { getAuthUser, getCurrentClientRecord } from "@/lib/auth-utils";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  WorkoutCalendar,
  type CalendarDayData,
  type MonthWorkoutStats,
} from "@/components/calendar/workout-calendar";
import {
  CLIENT_DATA_PAGE_SHELL,
  ClientStackPageHeader,
} from "@/components/client/client-app-page-parts";
import { getNowInTimezone } from "@/lib/calendar-date";

function pad2(n: number) {
  return n.toString().padStart(2, "0");
}

function formatDateInTimezone(d: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(d);
  const y = parts.find((p) => p.type === "year")?.value ?? "0000";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${y}-${m}-${day}`;
}

function clampMonthYear(y: number, m1: number, fallback: Date) {
  const year =
    Number.isFinite(y) && y >= 2020 && y <= 2100 ? y : fallback.getFullYear();
  let monthIndex = m1 - 1; // URL uses 1–12
  if (!Number.isFinite(monthIndex) || monthIndex < 0 || monthIndex > 11) {
    monthIndex = fallback.getMonth();
  }
  return { year, monthIndex };
}

function addMonths(year: number, monthIndex: number, delta: number) {
  const d = new Date(year, monthIndex + delta, 1);
  return { year: d.getFullYear(), monthIndex: d.getMonth() };
}

type Search = { y?: string; m?: string };

export default async function ClientCalendarPage({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  const user = await getAuthUser();
  if (!user) redirect("/auth/login");

  const [sp, supabase, clientRecord] = await Promise.all([
    searchParams,
    createClient(),
    getCurrentClientRecord(user.id),
  ]);

  if (!clientRecord) redirect("/client/dashboard");

  const { data: gymSettings } = clientRecord.coach_id
    ? await supabase
        .from("gym_settings")
        .select("timezone")
        .eq("admin_id", clientRecord.coach_id)
        .maybeSingle()
    : { data: null };

  const timeZone = gymSettings?.timezone || "America/Mexico_City";
  const now = getNowInTimezone(timeZone);
  const todayKey = formatDateInTimezone(new Date(), timeZone);

  const parsedY = sp.y != null ? Number(sp.y) : now.getFullYear();
  const parsedM = sp.m != null ? Number(sp.m) : now.getMonth() + 1;
  const { year, monthIndex } = clampMonthYear(parsedY, parsedM, now);

  // Widen UTC bounds by 1 day on each side so sessions near midnight in gym timezone are included
  const start = new Date(Date.UTC(year, monthIndex, 0, 0, 0, 0));
  const end = new Date(Date.UTC(year, monthIndex + 1, 2, 23, 59, 59));

  const [sessionsRes, latestSessionRes] = await Promise.all([
    supabase
      .from("workout_sessions")
      .select(
        "id, started_at, total_volume_kg, duration_minutes, status, routine_days(day_name, focus)",
      )
      .eq("client_id", clientRecord.id)
      .eq("status", "completed")
      .gte("started_at", start.toISOString())
      .lte("started_at", end.toISOString())
      .order("started_at", { ascending: true }),
    supabase
      .from("workout_sessions")
      .select("started_at")
      .eq("client_id", clientRecord.id)
      .eq("status", "completed")
      .not("started_at", "is", null)
      .order("started_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  const sessions = sessionsRes.data ?? [];
  const monthPrefix = `${year}-${pad2(monthIndex + 1)}-`;

  const sessionsByDate: Record<string, CalendarDayData> = {};
  const dayKeys = new Set<string>();
  let totalVolMonth = 0;
  let totalMinutesMonth = 0;
  let completedThisMonth = 0;

  for (const s of sessions) {
    if (!s.started_at) continue;
    const key = formatDateInTimezone(new Date(s.started_at), timeZone);
    if (!key.startsWith(monthPrefix)) continue;

    completedThisMonth += 1;
    dayKeys.add(key);

    if (!sessionsByDate[key]) {
      sessionsByDate[key] = {
        count: 0,
        totalVolumeKg: 0,
        lastSessionAt: null,
        sessions: [],
      };
    }

    const vol =
      typeof s.total_volume_kg === "number" && Number.isFinite(s.total_volume_kg)
        ? s.total_volume_kg
        : 0;
    const dur =
      typeof s.duration_minutes === "number" &&
      Number.isFinite(s.duration_minutes)
        ? s.duration_minutes
        : null;

    const rawRd = (
      s as {
        routine_days?:
          | { day_name?: string | null; focus?: string | null }
          | { day_name?: string | null; focus?: string | null }[]
          | null;
      }
    ).routine_days;
    const rdObj = Array.isArray(rawRd) ? rawRd[0] : rawRd;

    sessionsByDate[key].count += 1;
    sessionsByDate[key].totalVolumeKg += vol;
    sessionsByDate[key].lastSessionAt = s.started_at;
    sessionsByDate[key].sessions.push({
      id: s.id,
      startedAt: s.started_at,
      totalVolumeKg: vol,
      durationMinutes: dur,
      dayName: rdObj?.day_name ?? null,
      focus: rdObj?.focus ?? null,
    });

    totalVolMonth += vol;
    if (dur != null) totalMinutesMonth += dur;
  }

  let maxDayVolumeKg = 0;
  for (const v of Object.values(sessionsByDate)) {
    if (v.totalVolumeKg > maxDayVolumeKg) maxDayVolumeKg = v.totalVolumeKg;
  }

  const monthStats: MonthWorkoutStats = {
    totalVolumeKg: totalVolMonth,
    totalMinutes: totalMinutesMonth,
    sessionCount: completedThisMonth,
    uniqueDays: dayKeys.size,
    avgVolumePerSession:
      completedThisMonth > 0 ? totalVolMonth / completedThisMonth : 0,
    maxDayVolumeKg,
  };

  const prev = addMonths(year, monthIndex, -1);
  const next = addMonths(year, monthIndex, 1);
  const prevMonthHref = `/client/calendar?y=${prev.year}&m=${prev.monthIndex + 1}`;
  const nextMonthHref = `/client/calendar?y=${next.year}&m=${next.monthIndex + 1}`;
  const isCurrentMonth =
    year === now.getFullYear() && monthIndex === now.getMonth();
  const todayMonthHref = `/client/calendar?y=${now.getFullYear()}&m=${now.getMonth() + 1}`;

  let latestActiveMonth: { href: string; label: string } | null = null;
  if (completedThisMonth === 0 && latestSessionRes.data?.started_at) {
    const latestKey = formatDateInTimezone(
      new Date(latestSessionRes.data.started_at),
      timeZone,
    );
    const [ly, lm] = latestKey.split("-").map(Number);
    if (
      Number.isFinite(ly) &&
      Number.isFinite(lm) &&
      (ly !== year || lm - 1 !== monthIndex)
    ) {
      const latestLabel = new Date(ly, lm - 1, 1).toLocaleDateString("es-MX", {
        month: "long",
        year: "numeric",
      });
      latestActiveMonth = {
        href: `/client/calendar?y=${ly}&m=${lm}`,
        label: latestLabel,
      };
    }
  }

  const monthCaption = new Date(year, monthIndex, 1).toLocaleDateString("es-MX", {
    month: "long",
    year: "numeric",
  });

  const calendarSubtitle =
    completedThisMonth === 0
      ? `Sin sesiones completadas en ${monthCaption}`
      : `${completedThisMonth} ${completedThisMonth === 1 ? "sesión" : "sesiones"} completadas en ${monthCaption}`;

  return (
    <>
      <ClientStackPageHeader title="Calendario" subtitle={calendarSubtitle} />
      <div className={`${CLIENT_DATA_PAGE_SHELL} flex flex-col gap-5 sm:gap-6`}>
        <WorkoutCalendar
          year={year}
          monthIndex={monthIndex}
          todayKey={todayKey}
          timeZone={timeZone}
          isCurrentMonth={isCurrentMonth}
          sessionsByDate={sessionsByDate}
          monthStats={monthStats}
          prevMonthHref={prevMonthHref}
          nextMonthHref={nextMonthHref}
          todayMonthHref={todayMonthHref}
          latestActiveMonth={latestActiveMonth}
        />
      </div>
    </>
  );
}
