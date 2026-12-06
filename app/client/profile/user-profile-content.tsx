"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import {
  Bell,
  CalendarClock,
  Camera,
  CheckCircle2,
  CreditCard,
  Download,
  Dumbbell,
  Flame,
  Loader2,
  Lock,
  Receipt,
  Scale,
  ShieldAlert,
  Sparkles,
  Trophy,
  User,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { calculateLevel } from "@/lib/types";
import { Textarea } from "@/components/ui/textarea";
import {
  getVapidPublicKey,
  savePushSubscription,
  removePushSubscription,
} from "@/app/actions/web-push";
import {
  reportClientPain,
  resolveClientPainReport,
} from "@/app/actions/routine-overrides";
import { urlBase64ToUint8Array } from "@/lib/utils/web-push";
import { getR2PresignedUrl } from "@/app/actions/r2-storage";
import { R2_PUBLIC_URL } from "@/lib/constants";
import {
  detectPWAPlatform,
  isRunningStandalone,
  openPWAInstallPrompt,
} from "@/components/pwa-install-cta";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DatePicker } from "@/components/ui/date-picker";
import { FieldGroup, Field, FieldLabel } from "@/components/ui/field";
import { normalizeWeightUnit, type WeightUnit } from "@/lib/weight-units";
import { cn } from "@/lib/utils";

const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
const LAST_WEIGHT_UNIT_STORAGE_KEY = "rucoach:last-weight-unit";

const GOAL_LABELS: Record<string, string> = {
  lose_weight: "Perder peso",
  gain_muscle: "Ganar músculo",
  maintain: "Mantener",
  strength: "Fuerza",
  endurance: "Resistencia",
};

const EXPERIENCE_LABELS: Record<string, string> = {
  beginner: "Principiante",
  intermediate: "Intermedio",
  advanced: "Avanzado",
};

const PAIN_REGION_LABELS: Record<string, string> = {
  hombro: "Hombro",
  codo: "Codo",
  muñeca: "Muñeca",
  espalda_baja: "Espalda baja",
  rodilla: "Rodilla",
  cadera: "Cadera",
  tobillo: "Tobillo",
  cuello: "Cuello",
  otro: "Otro",
};

function parseLocalDateYmd(ymd?: string | null): Date | undefined {
  if (!ymd) return undefined;
  const datePart = ymd.split("T")[0];
  const d = new Date(`${datePart}T12:00:00`);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

function formatLocalDateYmd(date?: Date): string | undefined {
  if (!date || Number.isNaN(date.getTime())) return undefined;
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

const CLIENT_PAYMENT_METHOD_LABELS: Record<string, string> = {
  cash: "Efectivo",
  transfer: "Transferencia",
  card: "Tarjeta",
  other: "Otro",
};

export interface ClientMembershipSummary {
  status: string;
  membershipStart: string | null;
  membershipEnd: string | null;
  planName: string | null;
  planPrice: number | null;
  planDurationDays: number | null;
  planDescription: string | null;
}

export interface ClientPaymentHistoryItem {
  id: string;
  amount: number;
  paid_at: string | null;
  period_start: string | null;
  period_end: string | null;
  payment_method: string | null;
  reference: string | null;
  plan_name: string | null;
}

interface Profile {
  id: string;
  username?: string;
  avatar_url?: string;
  full_name?: string;
  email?: string;
  phone?: string;
  gender?: string;
  birth_date?: string;
  fitness_goal?: string;
  experience_level?: string;
  preferred_weight_unit?: WeightUnit;
  xp_points?: number;
  level?: number;
  streak_days?: number;
}

export function UserProfileContent({
  initialProfile,
  userId,
  userEmail,
  clientId,
  totalSessions = 0,
  membershipInfo,
  paymentHistory = [],
}: {
  initialProfile: Profile;
  userId: string;
  userEmail: string;
  clientId?: string;
  totalSessions?: number;
  membershipInfo?: ClientMembershipSummary | null;
  paymentHistory?: ClientPaymentHistoryItem[];
}) {
  const normalizedInitial: Profile = {
    ...(initialProfile || { id: userId }),
    preferred_weight_unit: normalizeWeightUnit(
      initialProfile?.preferred_weight_unit,
    ),
  };

  const [profile, setProfile] = useState<Profile>(normalizedInitial);
  const [savedSnapshot, setSavedSnapshot] = useState<Profile>(normalizedInitial);
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const supabase = createClient();

  const levelInfo = calculateLevel(profile.xp_points ?? 0);
  const xpProgressPct = Math.min(
    100,
    Math.max(0, Math.round(levelInfo.progress)),
  );

  // --- Password change state ---
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);

  // --- Push notifications & PWA state ---
  const [pushSupported, setPushSupported] = useState(false);
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [pushLoading, setPushLoading] = useState(false);
  const [standalone, setStandalone] = useState(true);
  const [isIOSDevice, setIsIOSDevice] = useState(false);

  // --- Pain / injury state ---
  const [painRegion, setPainRegion] = useState<string>("none");
  const [painSeverity, setPainSeverity] = useState<number>(3);
  const [painNotes, setPainNotes] = useState<string>("");
  const [painSaving, setPainSaving] = useState(false);
  const [activePainReports, setActivePainReports] = useState<
    {
      id: string;
      body_region: string;
      severity: number;
      notes: string | null;
      reported_at: string;
    }[]
  >([]);

  const hasUnsavedChanges = useMemo(() => {
    return (
      (profile.username ?? "") !== (savedSnapshot.username ?? "") ||
      (profile.full_name ?? "") !== (savedSnapshot.full_name ?? "") ||
      (profile.phone ?? "") !== (savedSnapshot.phone ?? "") ||
      (profile.gender ?? "") !== (savedSnapshot.gender ?? "") ||
      (profile.birth_date ?? "") !== (savedSnapshot.birth_date ?? "") ||
      (profile.fitness_goal ?? "") !== (savedSnapshot.fitness_goal ?? "") ||
      (profile.experience_level ?? "") !== (savedSnapshot.experience_level ?? "") ||
      normalizeWeightUnit(profile.preferred_weight_unit) !==
        normalizeWeightUnit(savedSnapshot.preferred_weight_unit)
    );
  }, [profile, savedSnapshot]);

  const membershipMetrics = useMemo(() => {
    if (!membershipInfo) return null;
    const endStr = membershipInfo.membershipEnd?.slice(0, 10);
    const startStr = membershipInfo.membershipStart?.slice(0, 10);
    const endDate = endStr ? new Date(`${endStr}T23:59:59`) : null;
    const startDate = startStr ? new Date(`${startStr}T00:00:00`) : null;
    const now = Date.now();
    const daysLeft =
      endDate && !Number.isNaN(endDate.getTime())
        ? Math.ceil((endDate.getTime() - now) / (1000 * 60 * 60 * 24))
        : null;
    const isExpired =
      membershipInfo.status === "expired" || (daysLeft !== null && daysLeft < 0);
    const isExpiringSoon = !isExpired && daysLeft !== null && daysLeft <= 5;

    let cyclePct = 100;
    if (
      startDate &&
      endDate &&
      !Number.isNaN(startDate.getTime()) &&
      !Number.isNaN(endDate.getTime()) &&
      endDate.getTime() > startDate.getTime()
    ) {
      const totalMs = endDate.getTime() - startDate.getTime();
      const remainingMs = Math.max(0, endDate.getTime() - now);
      cyclePct = Math.min(100, Math.max(0, Math.round((remainingMs / totalMs) * 100)));
    } else if (isExpired) {
      cyclePct = 0;
    }

    return { daysLeft, isExpired, isExpiringSoon, cyclePct };
  }, [membershipInfo]);

  useEffect(() => {
    setStandalone(isRunningStandalone());
    setIsIOSDevice(detectPWAPlatform().isIOS);
    if (
      typeof window !== "undefined" &&
      "Notification" in window &&
      "serviceWorker" in navigator &&
      "PushManager" in window
    ) {
      setPushSupported(true);
      if (Notification.permission === "granted") {
        navigator.serviceWorker
          .getRegistration()
          .then((reg) => reg?.pushManager.getSubscription())
          .then((sub) => {
            setPushSubscribed(Boolean(sub));
          })
          .catch(() => {});
      }
    }
  }, []);

  useEffect(() => {
    if (!clientId) return;
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase
        .from("client_pain_reports")
        .select("id, body_region, severity, notes, reported_at")
        .eq("client_id", clientId)
        .eq("is_active", true)
        .order("reported_at", { ascending: false });

      if (cancelled || error) return;
      setActivePainReports((data ?? []) as typeof activePainReports);
    })();
    return () => {
      cancelled = true;
    };
  }, [clientId, supabase]);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (file.size > MAX_AVATAR_BYTES) {
      toast.error("La imagen supera 2 MB. Elige una más ligera.");
      return;
    }

    setUploadingAvatar(true);
    try {
      const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
      const path = `avatars/${userId}/${Date.now()}.${ext}`;
      const signedUrl = await getR2PresignedUrl(path, file.type || "image/jpeg");

      const res = await fetch(signedUrl, {
        method: "PUT",
        body: file,
        headers: { "Content-Type": file.type || "image/jpeg" },
      });

      if (!res.ok) throw new Error("Error subiendo imagen a R2");

      const finalUrl = `${R2_PUBLIC_URL}/${path}`;
      const { error: updateError } = await supabase
        .from("profiles")
        .update({ avatar_url: finalUrl })
        .eq("id", userId);

      if (updateError) {
        toast.error("La foto se subió pero no pudimos actualizar tu perfil.");
        return;
      }

      setProfile((p) => ({ ...p, avatar_url: finalUrl }));
      setSavedSnapshot((p) => ({ ...p, avatar_url: finalUrl }));
      toast.success("Foto de perfil actualizada");
    } catch (err) {
      console.error("Error uploading client avatar:", err);
      toast.error("No pudimos subir la foto de perfil.");
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSaveProfile = async () => {
    if (!profile.full_name?.trim()) {
      toast.error("El nombre completo es obligatorio.");
      return;
    }

    const safeUnit = normalizeWeightUnit(profile.preferred_weight_unit);
    setSaving(true);
    try {
      const profilePayload = {
        username: profile.username?.trim() || null,
        full_name: profile.full_name.trim(),
        phone: profile.phone?.trim() || null,
        gender:
          profile.gender && profile.gender !== "none" ? profile.gender : null,
        birth_date: profile.birth_date || null,
        fitness_goal: profile.fitness_goal || null,
        experience_level: profile.experience_level || null,
        preferred_weight_unit: safeUnit,
      };

      const { error } = await supabase
        .from("profiles")
        .update(profilePayload)
        .eq("id", userId);

      if (error) {
        console.error("Error updating profile:", error);
        toast.error("No pudimos guardar. Intenta de nuevo.");
        return;
      }

      if (clientId) {
        await supabase
          .from("clients")
          .update({
            full_name: profile.full_name.trim(),
            phone: profile.phone?.trim() || "",
            gender:
              profile.gender && profile.gender !== "none"
                ? profile.gender
                : null,
            birth_date: profile.birth_date || null,
          })
          .eq("id", clientId);
      }

      try {
        localStorage.setItem(LAST_WEIGHT_UNIT_STORAGE_KEY, safeUnit);
      } catch {
        // ignore storage errors
      }

      const nextSaved = { ...profile, preferred_weight_unit: safeUnit };
      setProfile(nextSaved);
      setSavedSnapshot(nextSaved);
      toast.success("¡Perfil actualizado!");
    } catch (err) {
      console.error("Error in handleSaveProfile:", err);
      toast.error("No pudimos guardar el perfil. Intenta de nuevo.");
    } finally {
      setSaving(false);
    }
  };

  const handleSavePainReport = async () => {
    if (!clientId) return;
    if (painRegion === "none") {
      toast.error("Selecciona una zona");
      return;
    }

    setPainSaving(true);
    try {
      const res = await reportClientPain({
        clientId,
        bodyRegion: painRegion,
        severity: painSeverity,
        notes: painNotes,
      });

      if (!res.success || !res.report) {
        toast.error(
          res.error || "No pudimos guardar tu reporte. Intenta de nuevo.",
        );
        return;
      }

      setActivePainReports((prev) => [res.report!, ...prev]);
      setPainRegion("none");
      setPainSeverity(3);
      setPainNotes("");
      toast.success("Reporte guardado y enviado a tu coach");
    } finally {
      setPainSaving(false);
    }
  };

  const handleResolvePainReport = async (id: string) => {
    if (!clientId) return;
    const res = await resolveClientPainReport(id);

    if (!res.success) {
      toast.error(res.error || "No pudimos actualizar el reporte.");
      return;
    }

    setActivePainReports((prev) => prev.filter((r) => r.id !== id));
    toast.success("Reporte marcado como resuelto");
  };

  const handleChangePassword = async () => {
    if (newPassword.length < 6) {
      toast.error("La nueva contraseña debe tener al menos 6 caracteres.");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("Las contraseñas no coinciden.");
      return;
    }

    setChangingPassword(true);
    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (error) {
        toast.error(error.message || "No se pudo actualizar la contraseña.");
        return;
      }
      setNewPassword("");
      setConfirmPassword("");
      toast.success("¡Contraseña actualizada correctamente!");
    } catch {
      toast.error("Error inesperado al actualizar la contraseña.");
    } finally {
      setChangingPassword(false);
    }
  };

  const handleTogglePush = async (checked: boolean) => {
    if (!pushSupported) {
      toast.error("Tu navegador no soporta notificaciones Push.");
      return;
    }

    setPushLoading(true);
    try {
      if (checked) {
        const perm = await Notification.requestPermission();
        if (perm !== "granted") {
          toast.error("Permiso de notificaciones denegado en el navegador.");
          setPushSubscribed(false);
          return;
        }

        const vapidKey =
          process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ||
          (await getVapidPublicKey());
        if (!vapidKey) {
          toast.error("Falta configurar la clave pública VAPID.");
          setPushSubscribed(false);
          return;
        }

        const swUrl =
          process.env.NODE_ENV === "development" ? "/push-sw.js" : "/sw.js";
        const reg =
          (await navigator.serviceWorker.getRegistration()) ||
          (await navigator.serviceWorker
            .register(swUrl, { scope: "/" })
            .catch(() =>
              navigator.serviceWorker.register("/push-sw.js", { scope: "/" }),
            ));
        const readyReg = reg.active ? reg : await navigator.serviceWorker.ready;

        const subscription = await readyReg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidKey),
        });

        const res = await savePushSubscription(subscription.toJSON());
        if (!res.success) {
          toast.error(res.error || "No se pudo guardar la suscripción Push.");
          setPushSubscribed(false);
          return;
        }

        setPushSubscribed(true);
        toast.success("Notificaciones Push activadas en este dispositivo.");
      } else {
        const reg = await navigator.serviceWorker.getRegistration();
        const sub = await reg?.pushManager.getSubscription();
        if (sub) {
          const endpoint = sub.endpoint;
          await sub.unsubscribe();
          await removePushSubscription(endpoint);
        }
        setPushSubscribed(false);
        toast.success("Notificaciones Push desactivadas en este dispositivo.");
      }
    } catch (err) {
      console.error("Error configurando notificaciones push:", err);
      toast.error("No se pudieron configurar las notificaciones Push.");
    } finally {
      setPushLoading(false);
    }
  };

  // Ring geometry for Athlete Level Avatar
  const ringRadius = 46;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset =
    ringCircumference - (xpProgressPct / 100) * ringCircumference;
  const displayName = profile.full_name?.trim() || "Atleta RU Coach";
  const initials = displayName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 sm:gap-6">
      {/* ─── HERO ATHLETE PASS 2026 ─── */}
      <div className="relative overflow-hidden rounded-3xl border border-border/80 bg-card p-5 shadow-md sm:p-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 size-64 rounded-full bg-[radial-gradient(circle,color-mix(in_oklch,var(--primary)_20%,transparent)_0%,transparent_70%)]"
        />

        <div className="relative z-10 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          {/* Identity & Progress Ring Avatar */}
          <div className="flex min-w-0 items-center gap-4 sm:gap-5">
            <div className="relative shrink-0">
              <svg
                className="size-[96px] -rotate-90 sm:size-[104px]"
                viewBox="0 0 104 104"
                aria-hidden="true"
              >
                <circle
                  cx="52"
                  cy="52"
                  r={ringRadius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="4"
                  className="text-border/70"
                />
                <circle
                  cx="52"
                  cy="52"
                  r={ringRadius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringDashOffset}
                  className="text-primary transition-all duration-700"
                />
              </svg>
              <div className="absolute inset-[9px] overflow-hidden rounded-full border border-border/70 bg-muted">
                {profile.avatar_url ? (
                  <Image
                    src={profile.avatar_url}
                    alt={displayName}
                    fill
                    className="object-cover"
                    sizes="96px"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-xl font-black text-muted-foreground">
                    {initials || "RU"}
                  </div>
                )}
              </div>
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleAvatarUpload}
                disabled={uploadingAvatar}
                className="sr-only"
                id={`client-avatar-${userId}`}
              />
              <button
                type="button"
                onClick={() => avatarInputRef.current?.click()}
                disabled={uploadingAvatar}
                aria-label="Cambiar foto de perfil"
                className="absolute right-0 bottom-0 flex size-8 items-center justify-center rounded-full border-2 border-card bg-primary text-primary-foreground shadow-md transition-transform hover:scale-105 active:scale-95 disabled:opacity-60"
              >
                {uploadingAvatar ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Camera className="size-3.5" />
                )}
              </button>
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/12 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-[0.14em] text-primary">
                  <Sparkles className="size-2.5" />
                  Nivel {levelInfo.level}
                </span>
                {membershipMetrics && (
                  <Badge
                    variant="outline"
                    className={cn(
                      "rounded-full text-[10px] font-bold",
                      membershipMetrics.isExpired
                        ? "border-destructive/40 bg-destructive/15 text-destructive"
                        : membershipMetrics.isExpiringSoon
                          ? "border-warning/40 bg-warning/15 text-warning-foreground"
                          : "border-success/35 bg-success/15 text-success",
                    )}
                  >
                    {membershipMetrics.isExpired
                      ? "Membresía vencida"
                      : membershipMetrics.daysLeft !== null
                        ? `Activa · ${membershipMetrics.daysLeft}d`
                        : "Membresía activa"}
                  </Badge>
                )}
              </div>

              <h2 className="mt-1.5 truncate text-xl font-black tracking-tight text-foreground sm:text-2xl">
                {displayName}
              </h2>

              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                {profile.username && (
                  <span className="font-semibold text-foreground/80">
                    @{profile.username}
                  </span>
                )}
                {profile.fitness_goal && GOAL_LABELS[profile.fitness_goal] && (
                  <>
                    <span className="opacity-40">•</span>
                    <span>{GOAL_LABELS[profile.fitness_goal]}</span>
                  </>
                )}
                {profile.experience_level &&
                  EXPERIENCE_LABELS[profile.experience_level] && (
                    <>
                      <span className="opacity-40">•</span>
                      <span>{EXPERIENCE_LABELS[profile.experience_level]}</span>
                    </>
                  )}
              </div>

              {/* XP Progress micro-bar */}
              <div className="mt-2.5 max-w-xs">
                <div className="mb-1 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  <span>Progreso a Nivel {levelInfo.level + 1}</span>
                  <span className="tabular-nums text-primary">
                    {xpProgressPct}%
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary transition-all duration-700"
                    style={{ width: `${xpProgressPct}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* 3 Bento KPI Tiles */}
          <div className="grid grid-cols-3 gap-2.5 lg:w-[340px] lg:shrink-0">
            <div className="flex min-w-0 flex-col justify-between rounded-2xl border border-border/60 bg-background/70 p-3 text-center">
              <span className="inline-flex items-center justify-center gap-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                <Trophy className="size-3 text-primary" />
                XP
              </span>
              <p className="mt-1 text-lg font-black tabular-nums text-foreground sm:text-xl">
                {(profile.xp_points ?? 0).toLocaleString("es-MX")}
              </p>
            </div>
            <div className="flex min-w-0 flex-col justify-between rounded-2xl border border-border/60 bg-background/70 p-3 text-center">
              <span className="inline-flex items-center justify-center gap-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                <Flame className="size-3 text-primary" />
                Racha
              </span>
              <p className="mt-1 text-lg font-black tabular-nums text-primary sm:text-xl">
                {profile.streak_days ?? 0}d
              </p>
            </div>
            <div className="flex min-w-0 flex-col justify-between rounded-2xl border border-border/60 bg-background/70 p-3 text-center">
              <span className="inline-flex items-center justify-center gap-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                <Dumbbell className="size-3 text-primary" />
                Sesiones
              </span>
              <p className="mt-1 text-lg font-black tabular-nums text-foreground sm:text-xl">
                {totalSessions}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* ─── TABS NAVIGATION ─── */}
      <Tabs defaultValue="account" className="flex flex-col gap-5">
        <TabsList
          className={cn(
            "grid h-auto w-full gap-1 rounded-2xl border border-border/60 bg-muted/50 p-1 sm:inline-flex sm:w-auto sm:items-center",
            membershipInfo ? "grid-cols-4" : "grid-cols-3",
          )}
        >
          <TabsTrigger
            value="account"
            className="flex min-h-11 min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 text-[11px] font-bold sm:min-h-10 sm:flex-none sm:shrink-0 sm:flex-row sm:gap-2 sm:px-4 sm:py-2 sm:text-sm"
          >
            <User className="size-4 shrink-0" />
            <span className="truncate sm:overflow-visible sm:whitespace-nowrap">Cuenta</span>
          </TabsTrigger>
          <TabsTrigger
            value="training"
            className="relative flex min-h-11 min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 text-[11px] font-bold sm:min-h-10 sm:flex-none sm:shrink-0 sm:flex-row sm:gap-2 sm:px-4 sm:py-2 sm:text-sm"
          >
            <Dumbbell className="size-4 shrink-0" />
            <span className="truncate sm:overflow-visible sm:whitespace-nowrap">Entreno</span>
            {activePainReports.length > 0 && (
              <span className="absolute top-1 right-1 flex size-4 items-center justify-center rounded-full bg-amber-500/20 text-[9px] font-black text-amber-500 sm:static sm:ml-0.5">
                {activePainReports.length}
              </span>
            )}
          </TabsTrigger>
          {membershipInfo && (
            <TabsTrigger
              value="membership"
              className="flex min-h-11 min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 text-[11px] font-bold sm:min-h-10 sm:flex-none sm:shrink-0 sm:flex-row sm:gap-2 sm:px-4 sm:py-2 sm:text-sm"
            >
              <CreditCard className="size-4 shrink-0" />
              <span className="truncate sm:hidden">Plan</span>
              <span className="hidden whitespace-nowrap sm:inline">Membresía</span>
            </TabsTrigger>
          )}
          <TabsTrigger
            value="security"
            className="flex min-h-11 min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 text-[11px] font-bold sm:min-h-10 sm:flex-none sm:shrink-0 sm:flex-row sm:gap-2 sm:px-4 sm:py-2 sm:text-sm"
          >
            <Lock className="size-4 shrink-0" />
            <span className="truncate sm:overflow-visible sm:whitespace-nowrap">Seguridad</span>
          </TabsTrigger>
        </TabsList>

        {/* ─── TAB 1: CUENTA ─── */}
        <TabsContent value="account" className="mt-0">
          <Card className="rounded-3xl border-border/80 shadow-sm">
            <CardHeader>
              <CardTitle>Información personal</CardTitle>
              <CardDescription>
                Mantén tus datos al día para tu seguimiento y comunicación con el coach.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-5">
              <FieldGroup>
                <Field>
                  <FieldLabel>Email</FieldLabel>
                  <Input value={userEmail} disabled className="bg-muted/60" />
                </Field>

                <div className="grid gap-4 md:grid-cols-2">
                  <Field>
                    <FieldLabel>Usuario</FieldLabel>
                    <Input
                      value={profile.username || ""}
                      onChange={(e) =>
                        setProfile({ ...profile, username: e.target.value })
                      }
                      placeholder="Tu usuario"
                    />
                  </Field>
                  <Field>
                    <FieldLabel>Nombre completo</FieldLabel>
                    <Input
                      value={profile.full_name || ""}
                      onChange={(e) =>
                        setProfile({ ...profile, full_name: e.target.value })
                      }
                      placeholder="Tu nombre"
                    />
                  </Field>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <Field>
                    <FieldLabel>Teléfono</FieldLabel>
                    <Input
                      value={profile.phone || ""}
                      onChange={(e) =>
                        setProfile({ ...profile, phone: e.target.value })
                      }
                      placeholder="Tu número"
                    />
                  </Field>

                  <Field>
                    <FieldLabel>Fecha de nacimiento</FieldLabel>
                    <DatePicker
                      date={parseLocalDateYmd(profile.birth_date)}
                      setDate={(date) =>
                        setProfile({
                          ...profile,
                          birth_date: formatLocalDateYmd(date),
                        })
                      }
                      placeholder="Tu fecha"
                    />
                  </Field>
                </div>

                <Field>
                  <FieldLabel>Género</FieldLabel>
                  <Select
                    value={profile.gender || ""}
                    onValueChange={(value) =>
                      setProfile({ ...profile, gender: value })
                    }
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Seleccionar género" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none" disabled className="hidden">
                        Seleccionar
                      </SelectItem>
                      <SelectItem value="male">Masculino</SelectItem>
                      <SelectItem value="female">Femenino</SelectItem>
                      <SelectItem value="other">Otro</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>
              </FieldGroup>

              <div className="flex flex-col gap-2 border-t border-border/50 pt-4 sm:flex-row sm:items-center sm:justify-between">
                <span className="text-xs text-muted-foreground">
                  {hasUnsavedChanges
                    ? "Tienes cambios sin guardar."
                    : "Tus datos están actualizados."}
                </span>
                <Button
                  onClick={handleSaveProfile}
                  size="lg"
                  className="w-full rounded-xl font-bold sm:w-auto"
                  disabled={saving || !hasUnsavedChanges}
                >
                  {saving ? "Guardando…" : "Guardar cambios"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ─── TAB 2: ENTRENO Y PREFERENCIAS ─── */}
        <TabsContent value="training" className="mt-0">
          <div className="grid gap-5 lg:grid-cols-12">
            {/* Fitness Profile & Preferred Weight Unit */}
            <Card className="rounded-3xl border-border/80 shadow-sm lg:col-span-6">
              <CardHeader>
                <CardTitle>Preferencias de entrenamiento</CardTitle>
                <CardDescription>
                  Ajusta tu objetivo, nivel y unidad por defecto para tus rutinas.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-5">
                {/* Default Weight Unit Preference */}
                <div className="flex flex-col gap-3 rounded-2xl border border-border/70 bg-muted/20 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      <Scale className="mt-0.5 size-4 shrink-0 text-primary" />
                      <div>
                        <p className="text-sm font-bold text-foreground">
                          Unidad de peso por defecto
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          Tus gráficas se mantienen en kg. Dentro de cada rutina siempre podrás cambiar entre KG y LB por ejercicio.
                        </p>
                      </div>
                    </div>
                  </div>
                  <div
                    role="radiogroup"
                    aria-label="Unidad de peso por defecto"
                    className="grid grid-cols-2 gap-1.5 rounded-xl border border-border/70 bg-background/80 p-1"
                  >
                    {(
                      [
                        { value: "kg", label: "KG", hint: "±1 kg" },
                        { value: "lb", label: "LB", hint: "±2.5 lb" },
                      ] as const
                    ).map((opt) => {
                      const active =
                        normalizeWeightUnit(profile.preferred_weight_unit) ===
                        opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() =>
                            setProfile({
                              ...profile,
                              preferred_weight_unit: opt.value,
                            })
                          }
                          className={cn(
                            "flex h-10 items-center justify-center gap-1.5 rounded-lg px-2.5 text-center transition-all whitespace-nowrap",
                            active
                              ? "bg-primary text-primary-foreground shadow-xs"
                              : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
                          )}
                        >
                          <span className="text-xs font-black uppercase tracking-wider">
                            {opt.label}
                          </span>
                          <span
                            className={cn(
                              "text-[11px] font-semibold tabular-nums",
                              active
                                ? "text-primary-foreground/80"
                                : "text-muted-foreground",
                            )}
                          >
                            · {opt.hint}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <FieldGroup>
                  <Field>
                    <FieldLabel>Objetivo</FieldLabel>
                    <Select
                      value={profile.fitness_goal || ""}
                      onValueChange={(value) =>
                        setProfile({ ...profile, fitness_goal: value })
                      }
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Seleccionar objetivo" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="lose_weight">Perder peso</SelectItem>
                        <SelectItem value="gain_muscle">Ganar músculo</SelectItem>
                        <SelectItem value="maintain">Mantener</SelectItem>
                        <SelectItem value="strength">Fuerza</SelectItem>
                        <SelectItem value="endurance">Resistencia</SelectItem>
                      </SelectContent>
                    </Select>
                  </Field>

                  <Field>
                    <FieldLabel>Experiencia</FieldLabel>
                    <Select
                      value={profile.experience_level || ""}
                      onValueChange={(value) =>
                        setProfile({ ...profile, experience_level: value })
                      }
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Seleccionar nivel" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="beginner">Principiante</SelectItem>
                        <SelectItem value="intermediate">Intermedio</SelectItem>
                        <SelectItem value="advanced">Avanzado</SelectItem>
                      </SelectContent>
                    </Select>
                  </Field>
                </FieldGroup>

                <div className="border-t border-border/50 pt-4">
                  <Button
                    onClick={handleSaveProfile}
                    size="lg"
                    className="w-full rounded-xl font-bold"
                    disabled={saving || !hasUnsavedChanges}
                  >
                    {saving ? "Guardando…" : "Guardar preferencias"}
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Pain / Injury Intake */}
            {clientId && (
              <Card className="rounded-3xl border-border/80 shadow-sm lg:col-span-6">
                <CardHeader>
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle className="flex items-center gap-2">
                      <ShieldAlert className="size-4 text-primary" aria-hidden />
                      Dolor o lesión
                    </CardTitle>
                    {activePainReports.length > 0 && (
                      <Badge
                        variant="outline"
                        className="border-amber-500/40 bg-amber-500/15 text-amber-500 text-[10px] font-bold"
                      >
                        {activePainReports.length} activo(s)
                      </Badge>
                    )}
                  </div>
                  <CardDescription>
                    Avisa a tu coach si sientes alguna molestia para ajustar cargas y cuidar tu recuperación.
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-4">
                  <FieldGroup>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field>
                        <FieldLabel>Zona</FieldLabel>
                        <Select value={painRegion} onValueChange={setPainRegion}>
                          <SelectTrigger className="w-full">
                            <SelectValue placeholder="Selecciona una zona" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">Selecciona…</SelectItem>
                            <SelectItem value="hombro">Hombro</SelectItem>
                            <SelectItem value="codo">Codo</SelectItem>
                            <SelectItem value="muñeca">Muñeca</SelectItem>
                            <SelectItem value="espalda_baja">Espalda baja</SelectItem>
                            <SelectItem value="rodilla">Rodilla</SelectItem>
                            <SelectItem value="cadera">Cadera</SelectItem>
                            <SelectItem value="tobillo">Tobillo</SelectItem>
                            <SelectItem value="cuello">Cuello</SelectItem>
                            <SelectItem value="otro">Otro</SelectItem>
                          </SelectContent>
                        </Select>
                      </Field>

                      <Field>
                        <FieldLabel>Severidad ({painSeverity}/10)</FieldLabel>
                        <Input
                          type="number"
                          min={0}
                          max={10}
                          value={painSeverity}
                          onChange={(e) =>
                            setPainSeverity(
                              Math.max(
                                0,
                                Math.min(10, Number(e.target.value) || 0),
                              ),
                            )
                          }
                        />
                      </Field>
                    </div>

                    <Field>
                      <FieldLabel>Notas</FieldLabel>
                      <Textarea
                        value={painNotes}
                        onChange={(e) => setPainNotes(e.target.value)}
                        placeholder="¿Qué sientes? ¿Cuándo aparece? ¿Qué ejercicio lo detona?"
                        className="min-h-[76px]"
                      />
                    </Field>

                    <Button
                      onClick={handleSavePainReport}
                      disabled={painSaving}
                      variant="secondary"
                      className="w-full rounded-xl font-bold"
                    >
                      {painSaving ? "Enviando…" : "Registrar molestia"}
                    </Button>
                  </FieldGroup>

                  {activePainReports.length > 0 ? (
                    <div className="flex flex-col gap-2 border-t border-border/50 pt-3">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                        Reportes activos
                      </span>
                      {activePainReports.map((r) => (
                        <div
                          key={r.id}
                          className="flex items-start justify-between gap-3 rounded-2xl border border-border/60 bg-muted/20 p-3 text-sm"
                        >
                          <div className="min-w-0">
                            <div className="font-bold text-foreground">
                              {PAIN_REGION_LABELS[r.body_region] ?? r.body_region}{" "}
                              <span className="text-primary tabular-nums">
                                · {r.severity}/10
                              </span>
                            </div>
                            {r.notes && (
                              <p className="mt-1 text-xs text-muted-foreground text-pretty">
                                {r.notes}
                              </p>
                            )}
                          </div>
                          <Button
                            variant="outline"
                            size="sm"
                            className="shrink-0 rounded-xl text-xs"
                            onClick={() => handleResolvePainReport(r.id)}
                          >
                            Resuelto
                          </Button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      Sin molestias activas registradas. ¡A entrenar con todo!
                    </p>
                  )}
                </CardContent>
              </Card>
            )}
          </div>
        </TabsContent>

        {/* ─── TAB 3: MEMBRESÍA Y PAGOS (APPLE WALLET PASS STYLE) ─── */}
        {membershipInfo && membershipMetrics && (
          <TabsContent value="membership" className="mt-0">
            <div className="flex flex-col gap-5">
              {/* Membership Pass Card */}
              <div className="relative overflow-hidden rounded-3xl border border-primary/25 bg-card p-5 shadow-md sm:p-6">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-20 -right-16 size-56 rounded-full bg-[radial-gradient(circle,color-mix(in_oklch,var(--primary)_18%,transparent)_0%,transparent_70%)]"
                />
                <div className="relative z-10 flex flex-col gap-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <span className="text-[10px] font-black uppercase tracking-[0.2em] text-primary">
                        Pase de Membresía · RU Coach
                      </span>
                      <h3 className="mt-1 text-xl font-black tracking-tight text-foreground sm:text-2xl">
                        {membershipInfo.planName || "Plan Personalizado"}
                      </h3>
                      {membershipInfo.planPrice != null && (
                        <p className="mt-0.5 text-sm font-bold tabular-nums text-muted-foreground">
                          $
                          {membershipInfo.planPrice.toLocaleString("es-MX", {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}{" "}
                          MXN
                        </p>
                      )}
                    </div>

                    <Badge
                      variant="outline"
                      className={cn(
                        "rounded-full px-3 py-1 text-xs font-bold",
                        membershipMetrics.isExpired
                          ? "border-destructive/40 bg-destructive/15 text-destructive"
                          : membershipMetrics.isExpiringSoon
                            ? "border-warning/40 bg-warning/15 text-warning-foreground"
                            : "border-success/35 bg-success/15 text-success",
                      )}
                    >
                      {membershipMetrics.isExpired ? (
                        "Membresía vencida"
                      ) : membershipMetrics.isExpiringSoon ? (
                        <>
                          <CalendarClock className="mr-1 size-3.5" />
                          Por vencer · {membershipMetrics.daysLeft}d
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="mr-1 size-3.5" />
                          Activa
                          {membershipMetrics.daysLeft !== null
                            ? ` · ${membershipMetrics.daysLeft}d restantes`
                            : ""}
                        </>
                      )}
                    </Badge>
                  </div>

                  {/* Cycle Progress Bar */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-muted-foreground">
                      <span>
                        Inicio:{" "}
                        <strong className="text-foreground">
                          {membershipInfo.membershipStart
                            ? parseLocalDateYmd(
                                membershipInfo.membershipStart,
                              )?.toLocaleDateString("es-MX", {
                                day: "numeric",
                                month: "short",
                                year: "numeric",
                              })
                            : "—"}
                        </strong>
                      </span>
                      <span>
                        Corte:{" "}
                        <strong className="text-foreground">
                          {membershipInfo.membershipEnd
                            ? parseLocalDateYmd(
                                membershipInfo.membershipEnd,
                              )?.toLocaleDateString("es-MX", {
                                day: "numeric",
                                month: "short",
                                year: "numeric",
                              })
                            : "—"}
                        </strong>
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className={cn(
                          "h-full rounded-full transition-all duration-700",
                          membershipMetrics.isExpired
                            ? "bg-destructive"
                            : membershipMetrics.isExpiringSoon
                              ? "bg-amber-500"
                              : "bg-primary",
                        )}
                        style={{ width: `${membershipMetrics.cyclePct}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Payment History */}
              <Card className="rounded-3xl border-border/80 shadow-sm">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Receipt className="size-4 text-primary" />
                    Historial de Pagos ({paymentHistory.length})
                  </CardTitle>
                  <CardDescription>
                    Recibos y vigencias registrados en tu cuenta.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {paymentHistory.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-border/60 bg-muted/10 p-5 text-center text-xs text-muted-foreground">
                      Aún no hay recibos de pago registrados en tu historial.
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2.5">
                      {paymentHistory.map((p) => {
                        const isPending = !p.paid_at;
                        const paidDate = p.paid_at
                          ? parseLocalDateYmd(p.paid_at)?.toLocaleDateString(
                              "es-MX",
                              {
                                day: "numeric",
                                month: "short",
                                year: "numeric",
                              },
                            )
                          : null;
                        const startStr = p.period_start
                          ? parseLocalDateYmd(
                              p.period_start,
                            )?.toLocaleDateString("es-MX", {
                              day: "numeric",
                              month: "short",
                            })
                          : null;
                        const endStr = p.period_end
                          ? parseLocalDateYmd(p.period_end)?.toLocaleDateString(
                              "es-MX",
                              {
                                day: "numeric",
                                month: "short",
                                year: "numeric",
                              },
                            )
                          : null;
                        const methodLabel = p.payment_method
                          ? (CLIENT_PAYMENT_METHOD_LABELS[p.payment_method] ??
                            p.payment_method)
                          : null;

                        return (
                          <div
                            key={p.id}
                            className="flex flex-col gap-2 rounded-2xl border border-border/60 bg-muted/15 p-3.5 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-bold text-foreground">
                                  {p.plan_name || "Mensualidad de Asesoría"}
                                </span>
                                <Badge
                                  variant="outline"
                                  className={
                                    !isPending
                                      ? "border-success/30 bg-success/12 text-success text-[10px] font-bold"
                                      : "border-warning/35 bg-warning/12 text-warning-foreground text-[10px] font-bold"
                                  }
                                >
                                  {!isPending ? "Liquidado" : "Pendiente"}
                                </Badge>
                              </div>
                              <p className="mt-0.5 text-xs text-muted-foreground">
                                {paidDate
                                  ? `Pagado el ${paidDate}`
                                  : "Pago pendiente de confirmación"}
                                {methodLabel ? ` • ${methodLabel}` : ""}
                                {startStr && endStr
                                  ? ` • Vigencia: ${startStr} – ${endStr}`
                                  : ""}
                              </p>
                              {p.reference && (
                                <p className="mt-0.5 text-[11px] italic text-muted-foreground/75">
                                  Ref: {p.reference}
                                </p>
                              )}
                            </div>
                            <div className="shrink-0 text-right">
                              <span className="text-base font-black tabular-nums text-foreground">
                                $
                                {(p.amount ?? 0).toLocaleString("es-MX", {
                                  minimumFractionDigits: 2,
                                  maximumFractionDigits: 2,
                                })}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        )}

        {/* ─── TAB 4: SEGURIDAD Y NOTIFICACIONES ─── */}
        <TabsContent value="security" className="mt-0">
          <div className="grid gap-5 lg:grid-cols-12">
            {/* App & Push */}
            <Card className="rounded-3xl border-border/80 shadow-sm lg:col-span-6">
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="flex items-center gap-2">
                    <Bell className="size-4 text-primary" aria-hidden />
                    Notificaciones y App
                  </CardTitle>
                  <Badge
                    variant="outline"
                    className={cn(
                      "rounded-full text-[10px] font-bold",
                      pushSubscribed
                        ? "border-success/35 bg-success/15 text-success"
                        : "border-border bg-muted/40 text-muted-foreground",
                    )}
                  >
                    {pushSubscribed ? "Push activas" : "Push inactivas"}
                  </Badge>
                </div>
                <CardDescription>
                  Mantén tus alertas y el acceso directo de RU Coach configurados en este dispositivo.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                {!standalone && (
                  <div className="flex flex-col justify-between gap-3 rounded-2xl border border-primary/30 bg-primary/8 p-4 sm:flex-row sm:items-center">
                    <div className="flex items-start gap-3">
                      <Download
                        className="mt-0.5 size-4 shrink-0 text-primary"
                        aria-hidden
                      />
                      <div className="flex flex-col gap-0.5">
                        <span className="text-sm font-bold">
                          Instalar aplicación
                        </span>
                        <span className="text-xs text-muted-foreground">
                          Pantalla completa, acceso rápido y notificaciones nativas.
                        </span>
                      </div>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => openPWAInstallPrompt()}
                      className="shrink-0 rounded-xl font-bold"
                    >
                      Instalar App
                    </Button>
                  </div>
                )}

                <div className="flex items-center justify-between gap-4 rounded-2xl border border-border/60 bg-muted/15 p-4">
                  <div className="flex items-start gap-3">
                    <Bell
                      className="mt-0.5 size-4 shrink-0 text-primary"
                      aria-hidden
                    />
                    <div className="flex flex-col gap-0.5">
                      <span className="text-sm font-bold">
                        Alertas Push en este dispositivo
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {!pushSupported && isIOSDevice && !standalone
                          ? "En iPhone/iPad, instala RU Coach en tu pantalla de inicio primero para activar alertas."
                          : "Mensajes del coach, cambios de rutina y recordatorios de membresía."}
                      </span>
                    </div>
                  </div>
                  <Switch
                    checked={pushSubscribed}
                    onCheckedChange={handleTogglePush}
                    disabled={!pushSupported || pushLoading}
                    aria-label="Activar notificaciones Push"
                  />
                </div>
              </CardContent>
            </Card>

            {/* Password */}
            <Card className="rounded-3xl border-border/80 shadow-sm lg:col-span-6">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Lock className="size-4 text-primary" aria-hidden />
                  Contraseña de acceso
                </CardTitle>
                <CardDescription>
                  Actualiza tu contraseña cuando lo necesites (mínimo 6 caracteres).
                </CardDescription>
              </CardHeader>
              <CardContent>
                <FieldGroup>
                  <Field>
                    <FieldLabel>Nueva contraseña</FieldLabel>
                    <PasswordInput
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Mínimo 6 caracteres"
                      autoComplete="new-password"
                    />
                  </Field>
                  <Field>
                    <FieldLabel>Confirmar contraseña</FieldLabel>
                    <PasswordInput
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Repite la contraseña"
                      autoComplete="new-password"
                    />
                  </Field>
                  <div className="pt-1">
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={handleChangePassword}
                      disabled={changingPassword || !newPassword}
                      className="w-full rounded-xl font-bold sm:w-auto"
                    >
                      {changingPassword
                        ? "Actualizando…"
                        : "Actualizar contraseña"}
                    </Button>
                  </div>
                </FieldGroup>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
