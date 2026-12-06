import { getAuthData } from "@/lib/auth-utils";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { GymSettingsForm } from "./gym-settings-form";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CreditCard, User, Settings } from "lucide-react";
import {
  ADMIN_DATA_PAGE_SHELL,
  AdminPageHeader,
} from "@/components/admin/admin-page-header";
import { CoachProfileSettings } from "@/components/admin/coach-profile-settings";
import { MembershipPlansSettings } from "@/components/admin/membership-plans-settings";
import { cn } from "@/lib/utils";

export default async function AdminSettingsPage({
  searchParams,
}: {
  searchParams?: Promise<{ tab?: string }>;
}) {
  const { user, role, profile } = await getAuthData();

  if (!user || role !== "admin") redirect("/auth/login");

  const resolvedParams = searchParams ? await searchParams : {};
  const validTabs = ["profile", "plans", "general"];
  const defaultTab =
    resolvedParams?.tab && validTabs.includes(resolvedParams.tab)
      ? resolvedParams.tab
      : "profile";

  const supabase = await createClient();
  const sevenDaysAgoIso = new Date(
    Date.now() - 7 * 24 * 60 * 60 * 1000,
  ).toISOString();

  const [
    { data: gymSettings },
    { data: membershipPlans },
    activeClientsRes,
    routinesRes,
    weeklySessionsRes,
  ] = await Promise.all([
    supabase
      .from("gym_settings")
      .select("gym_name, phone, schedule, currency, timezone")
      .eq("admin_id", user.id)
      .maybeSingle(),
    supabase
      .from("membership_plans")
      .select("id, name, duration_days, price, description, is_active, coach_id")
      .order("price", { ascending: true }),
    supabase
      .from("clients")
      .select("id", { count: "exact", head: true })
      .eq("status", "active"),
    supabase.from("routines").select("id", { count: "exact", head: true }),
    supabase
      .from("workout_sessions")
      .select("id", { count: "exact", head: true })
      .eq("status", "completed")
      .gte("created_at", sevenDaysAgoIso),
  ]);

  const normalizedPlans = (membershipPlans ?? []).map((p) => ({
    id: p.id,
    name: p.name,
    duration_days: Number(p.duration_days) || 30,
    price: Number(p.price) || 0,
    description: p.description ?? null,
    is_active: Boolean(p.is_active ?? true),
    coach_id: p.coach_id ?? null,
  }));

  return (
    <div className="min-h-full bg-background">
      <AdminPageHeader
        sticky
        title="Configuración"
        description="Administra los datos de tu negocio y la experiencia de tus asesorados."
      />

      <div className={cn(ADMIN_DATA_PAGE_SHELL, "space-y-8")}>
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
          <Tabs defaultValue={defaultTab} className="flex flex-col gap-6">
            <TabsList className="grid h-auto w-full grid-cols-3 gap-1 rounded-2xl border border-border/60 bg-muted/50 p-1 shadow-sm sm:inline-flex sm:w-auto sm:items-center">
              <TabsTrigger
                value="profile"
                className="flex min-h-11 min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 text-[11px] font-bold data-[state=active]:shadow-md sm:min-h-10 sm:flex-none sm:shrink-0 sm:flex-row sm:gap-2 sm:px-4 sm:py-2 sm:text-sm"
              >
                <User className="size-4 shrink-0" />
                <span className="truncate sm:hidden">Perfil</span>
                <span className="hidden whitespace-nowrap sm:inline">Mi perfil</span>
              </TabsTrigger>
              <TabsTrigger
                value="plans"
                className="flex min-h-11 min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 text-[11px] font-bold data-[state=active]:shadow-md sm:min-h-10 sm:flex-none sm:shrink-0 sm:flex-row sm:gap-2 sm:px-4 sm:py-2 sm:text-sm"
              >
                <CreditCard className="size-4 shrink-0" />
                <span className="truncate sm:hidden">Planes</span>
                <span className="hidden whitespace-nowrap sm:inline">Planes y Tarifas</span>
              </TabsTrigger>
              <TabsTrigger
                value="general"
                className="flex min-h-11 min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 text-[11px] font-bold data-[state=active]:shadow-md sm:min-h-10 sm:flex-none sm:shrink-0 sm:flex-row sm:gap-2 sm:px-4 sm:py-2 sm:text-sm"
              >
                <Settings className="size-4 shrink-0" />
                <span className="truncate sm:overflow-visible sm:whitespace-nowrap">General</span>
              </TabsTrigger>
            </TabsList>
            <TabsContent value="profile" className="mt-0">
              <CoachProfileSettings
                userId={user.id}
                userEmail={user.email ?? ""}
                initialFullName={profile?.full_name}
                initialAvatarUrl={profile?.avatar_url}
                gymName={gymSettings?.gym_name ?? "RU Coach"}
                stats={{
                  activeClients: activeClientsRes.count ?? 0,
                  routines: routinesRes.count ?? 0,
                  weeklySessions: weeklySessionsRes.count ?? 0,
                }}
              />
            </TabsContent>
            <TabsContent value="plans" className="mt-0">
              <MembershipPlansSettings
                initialPlans={normalizedPlans}
                currency={gymSettings?.currency ?? "MXN"}
              />
            </TabsContent>
            <TabsContent value="general" className="mt-0">
              <GymSettingsForm
                initialData={
                  gymSettings
                    ? {
                        gym_name: gymSettings.gym_name,
                        phone: gymSettings.phone ?? undefined,
                        schedule: gymSettings.schedule ?? undefined,
                        currency: gymSettings.currency ?? "MXN",
                        timezone: gymSettings.timezone ?? "America/Mexico_City",
                      }
                    : null
                }
              />
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
}
