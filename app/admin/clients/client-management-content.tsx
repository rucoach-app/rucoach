"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { toZonedWallClockDate } from "@/lib/calendar-date";
import {
  CardContent,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { AdminKpiStatCard } from "@/components/admin/admin-kpi-stat-card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  AdminCardWithActions,
  AdminCardHeaderWithActions,
  type AdminCardMenuSection,
} from "@/components/admin/admin-card-with-actions";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Users,
  UserCheck,
  UserX,
  CalendarX,
  Search,
  Eye,
  Edit2,
  Trash2,
  Dumbbell,
  Target,
  Calendar,
  AlertTriangle,
  AlertCircle,
  CreditCard,
  ArrowRight,
  MessageSquare,
} from "lucide-react";
import { deleteClient, updateClientStatus } from "@/app/actions/clients";
import { toast } from "sonner";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { getGoalLabel } from "@/lib/constants";
import { AdminClientStatusBadge } from "@/components/admin/admin-client-status-badge";

const CLIENT_STATUS_LABELS: Record<string, string> = {
  active: "Activo",
  expired: "Vencido",
  suspended: "Suspendido",
  inactive: "Inactivo",
  pending: "Pendiente",
  pending_payment: "Pendiente de pago",
};

export type ClientManagementCard = {
  id: string;
  userId?: string | null;
  fullName: string;
  email?: string | null;
  phone?: string | null;
  avatarUrl?: string | null;
  status: string;
  membershipEnd?: string | null;
  goal?: string | null;
  experienceLevel?: string | null;
  lastSessionAt?: string | null;
  daysSinceLastSession?: number | null;
  /** period_end del pago pagado más reciente (para contrastar con membership_end). */
  latestPaidPeriodEnd?: string | null;
  membershipVsLastPaymentMismatch?: boolean;
  planName?: string | null;
  assignedRoutineName?: string | null;
  createdAt: string;
};

interface ClientManagementContentProps {
  clients: ClientManagementCard[];
}

function parseLocalDate(dateStr: string) {
  return new Date(dateStr.includes("T") ? dateStr : `${dateStr}T12:00:00`);
}

function getEffectiveStatus(client: ClientManagementCard): string {
  if (client.status === "active" && client.membershipEnd) {
    const endDay = client.membershipEnd.slice(0, 10);
    if (new Date(`${endDay}T23:59:59`) < new Date()) {
      return "expired";
    }
  }
  return client.status;
}

export function ClientManagementContent({
  clients: initialClients,
}: ClientManagementContentProps) {
  const [clients, setClients] = useState(initialClients);
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState("all");
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const filteredClients = useMemo(() => {
    return clients.filter((c) => {
      const matchesSearch =
        c.fullName.toLowerCase().includes(search.toLowerCase()) ||
        c.email?.toLowerCase().includes(search.toLowerCase()) ||
        c.phone?.includes(search);

      if (!matchesSearch) return false;

      const effectiveStatus = getEffectiveStatus(c);
      if (activeTab === "all") return true;
      if (activeTab === "active") return effectiveStatus === "active";
      if (activeTab === "pending") return effectiveStatus === "pending";
      if (activeTab === "pending_payment") return effectiveStatus === "pending_payment";
      if (activeTab === "expired") return effectiveStatus === "expired";
      if (activeTab === "suspended") return effectiveStatus === "suspended";

      return true;
    });
  }, [clients, search, activeTab]);

  const stats = useMemo(() => {
    return {
      total: clients.length,
      active: clients.filter((c) => getEffectiveStatus(c) === "active").length,
      expired: clients.filter((c) => getEffectiveStatus(c) === "expired").length,
      suspended: clients.filter((c) => getEffectiveStatus(c) === "suspended").length,
      pending: clients.filter((c) => getEffectiveStatus(c) === "pending").length,
      pendingPayment: clients.filter((c) => getEffectiveStatus(c) === "pending_payment").length,
    };
  }, [clients]);

  const handleDelete = async () => {
    if (!deleteId) return;
    setIsDeleting(true);
    try {
      const result = await deleteClient(deleteId);
      if (result.success) {
        setClients(clients.filter((c) => c.id !== deleteId));
        toast.success("¡Asesorado eliminado correctamente!");
      } else {
        toast.error(
          result.error || "No pudimos eliminar al asesorado. Intenta de nuevo.",
        );
      }
    } catch {
      toast.error("No pudimos eliminar al asesorado. Revisa tu conexión.");
    } finally {
      setIsDeleting(false);
      setDeleteId(null);
    }
  };

  function formatLastWorkoutLabel(client: ClientManagementCard) {
    if (!client.lastSessionAt)
      return { primary: "Nunca" as const, secondary: null as string | null };
    const d = client.daysSinceLastSession;
    const zonedLast = toZonedWallClockDate(client.lastSessionAt);
    let primary: string;
    if (d === 0) primary = "Hoy";
    else if (d === 1) primary = "Ayer";
    else if (d != null && d < 7) primary = `Hace ${d} días`;
    else
      primary = format(zonedLast, "d MMM yyyy", {
        locale: es,
      });
    const secondary =
      d != null && d < 7
        ? format(zonedLast, "EEE d MMM · HH:mm", {
            locale: es,
          })
        : null;
    return { primary, secondary };
  }

  const handleStatusChange = async (
    clientId: string,
    userId: string | null | undefined,
    newStatus: string,
  ) => {
    try {
      const result = await updateClientStatus(clientId, newStatus);
      if (result.success) {
        setClients(
          clients.map((c) =>
            c.id === clientId ? { ...c, status: newStatus } : c,
          ),
        );
        const label =
          CLIENT_STATUS_LABELS[newStatus.toLowerCase()] ?? "actualizado";
        toast.success(`Asesorado marcado como «${label}».`);
      } else {
        toast.error("No pudimos cambiar el estado. Intenta de nuevo.");
      }
    } catch {
      toast.error("No pudimos cambiar el estado. Revisa tu conexión.");
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {/* KPIs — 2026 Obsidian + Gold */}
      <div className="grid min-w-0 grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
        <AdminKpiStatCard
          icon={Users}
          value={stats.total}
          label="Total"
          tone="primary"
        />
        <AdminKpiStatCard
          icon={UserCheck}
          value={stats.active}
          label="Activos"
          tone="success"
        />
        <AdminKpiStatCard
          icon={CalendarX}
          value={stats.expired}
          label="Vencidos"
          tone="destructive"
        />
        <AdminKpiStatCard
          icon={UserX}
          value={stats.suspended}
          label="Suspendidos"
          tone="warning"
        />
      </div>

      {/* Main Content */}
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="relative flex-1 xl:max-w-sm">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 z-10 size-4 text-muted-foreground" />
            <Input
              placeholder="Buscar por nombre, email o teléfono..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-11 rounded-2xl border-border/80 bg-card pl-10 text-base shadow-sm focus-visible:ring-primary/25 md:text-sm"
            />
          </div>
          <div className="w-full xl:w-auto">
            <Tabs
              value={activeTab}
              onValueChange={setActiveTab}
              className="hidden xl:block"
            >
              <TabsList className="inline-flex h-11 w-auto rounded-2xl border border-border/70 bg-card p-1 shadow-sm">
                <TabsTrigger
                  value="all"
                  className="shrink-0 gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-sm"
                >
                  <Users className="size-3.5" />
                  Todos
                </TabsTrigger>
                <TabsTrigger
                  value="active"
                  className="shrink-0 gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-sm"
                >
                  <UserCheck className="size-3.5" />
                  Activos
                </TabsTrigger>
                <TabsTrigger
                  value="pending"
                  className="shrink-0 gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-sm"
                >
                  <AlertCircle className="size-3.5" />
                  Pendientes
                </TabsTrigger>
                <TabsTrigger
                  value="pending_payment"
                  className="shrink-0 gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-sm"
                >
                  <CreditCard className="size-3.5" />
                  Falta Pago
                </TabsTrigger>
                <TabsTrigger
                  value="expired"
                  className="shrink-0 gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-sm"
                >
                  <CalendarX className="size-3.5" />
                  Vencidos
                </TabsTrigger>
                <TabsTrigger
                  value="suspended"
                  className="shrink-0 gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-sm"
                >
                  <UserX className="size-3.5" />
                  Susp.
                </TabsTrigger>
              </TabsList>
            </Tabs>
            <div className="block xl:hidden w-full">
              <Select value={activeTab} onValueChange={setActiveTab}>
                <SelectTrigger className="h-11 w-full rounded-2xl border-border/80 bg-card px-4 text-base font-bold text-foreground shadow-sm md:text-sm" aria-label="Seleccionar estado">
                  <SelectValue placeholder="Todos los estados">
                    {activeTab === "all"
                      ? "Todos"
                      : activeTab === "active"
                        ? "Activos"
                        : activeTab === "pending"
                          ? "Pendientes"
                          : activeTab === "pending_payment"
                            ? "Falta Pago"
                            : activeTab === "expired"
                              ? "Vencidos"
                              : "Suspendidos"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent className="rounded-xl">
                  <SelectGroup>
                    <SelectLabel className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/70 px-2 py-1.5">Estado</SelectLabel>
                    <SelectItem value="all" className="rounded-lg py-2.5">
                      <div className="flex items-center gap-2">
                        <Users className="size-4 text-muted-foreground" />
                        <span>Todos</span>
                      </div>
                    </SelectItem>
                    <SelectItem value="active" className="rounded-lg py-2.5">
                      <div className="flex items-center gap-2">
                        <UserCheck className="size-4 text-muted-foreground" />
                        <span>Activos</span>
                      </div>
                    </SelectItem>
                    <SelectItem value="pending" className="rounded-lg py-2.5">
                      <div className="flex items-center gap-2">
                        <AlertCircle className="size-4 text-muted-foreground" />
                        <span>Pendientes</span>
                      </div>
                    </SelectItem>
                    <SelectItem value="pending_payment" className="rounded-lg py-2.5">
                      <div className="flex items-center gap-2">
                        <span className="flex items-center justify-center size-4 border rounded-full border-amber-500/50 bg-amber-500/10 text-[10px] text-amber-600 font-bold">$</span>
                        <span>Falta Pago</span>
                      </div>
                    </SelectItem>
                    <SelectItem value="expired" className="rounded-lg py-2.5">
                      <div className="flex items-center gap-2">
                        <CalendarX className="size-4 text-muted-foreground" />
                        <span>Vencidos</span>
                      </div>
                    </SelectItem>
                    <SelectItem value="suspended" className="rounded-lg py-2.5">
                      <div className="flex items-center gap-2">
                        <UserX className="size-4 text-muted-foreground" />
                        <span>Suspendidos</span>
                      </div>
                    </SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {/* Bento Grid */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">
          {filteredClients.length === 0 ? (
            <div className="col-span-full py-12 text-center border-2 border-dashed rounded-xl">
              <p className="text-muted-foreground">
                No se encontraron asesorados
              </p>
            </div>
          ) : (
            filteredClients.map((client) => {
              const lastWorkout = formatLastWorkoutLabel(client);
              const menuSections: AdminCardMenuSection[] = [
                {
                  items: [
                    {
                      label: "Ver perfil",
                      icon: <Eye className="mr-2 size-4" />,
                      href: `/admin/clients/${client.id}`,
                    },
                    {
                      label: "Editar",
                      icon: <Edit2 className="mr-2 size-4" />,
                      href: `/admin/clients/${client.id}/edit`,
                    },
                    {
                      label: "Registrar pago / Renovar",
                      icon: <CreditCard className="mr-2 size-4" />,
                      href: `/admin/payments/new?clientId=${client.id}`,
                    },
                  ],
                },
                {
                  separatorBefore: true,
                  items: [
                    client.status === "active"
                      ? {
                          label: "Suspender",
                          icon: <UserX className="mr-2 size-4" />,
                          onClick: () =>
                            handleStatusChange(
                              client.id,
                              client.userId,
                              "suspended",
                            ),
                          className: "text-warning focus:text-warning",
                        }
                      : {
                          label: "Activar",
                          icon: <UserCheck className="mr-2 size-4" />,
                          onClick: () =>
                            handleStatusChange(
                              client.id,
                              client.userId,
                              "active",
                            ),
                          className: "text-success focus:text-success",
                        },
                  ],
                },
                {
                  separatorBefore: true,
                  items: [
                    {
                      label: "Eliminar",
                      icon: <Trash2 className="mr-2 size-4" />,
                      onClick: () => setDeleteId(client.id),
                      variant: "destructive" as const,
                    },
                  ],
                },
              ];
              return (
                <AdminCardWithActions
                  key={client.id}
                  menuSections={menuSections}
                  cardClassName="group overflow-hidden rounded-3xl border-border/80 bg-card shadow-md transition-all hover:border-primary/40"
                >
                  <AdminCardHeaderWithActions menuSections={menuSections}>
                    <Link
                      href={`/admin/clients/${client.id}`}
                      className="flex min-w-0 items-center gap-3.5 focus-visible:outline-none"
                    >
                      <Avatar className="size-12 shrink-0 rounded-2xl border border-border/80 bg-background shadow-xs transition-colors group-hover:border-primary/50">
                        {client.avatarUrl ? (
                          <AvatarImage
                            src={client.avatarUrl}
                            alt={client.fullName}
                            className="object-cover"
                          />
                        ) : null}
                        <AvatarFallback className="bg-primary/12 text-sm font-black text-primary">
                          {client.fullName.slice(0, 2).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1">
                        <CardTitle className="mb-1 line-clamp-2 text-base font-black leading-snug tracking-tight break-words transition-colors group-hover:text-primary">
                          {client.fullName}
                        </CardTitle>
                        <CardDescription className="truncate text-xs font-medium text-muted-foreground">
                          {client.email || "Sin email"}
                        </CardDescription>
                      </div>
                    </Link>
                    <div className="mt-3.5 flex flex-wrap items-center gap-2">
                      <AdminClientStatusBadge status={getEffectiveStatus(client)} />
                      {client.planName && (
                        <Badge
                          variant="secondary"
                          className="rounded-full border border-border/60 bg-background/70 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground"
                        >
                          {client.planName}
                        </Badge>
                      )}
                    </div>
                  </AdminCardHeaderWithActions>
                  <CardContent className="flex flex-col gap-3 px-4.5 pb-4.5 pt-2">
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="flex flex-col gap-1 rounded-2xl border border-border/60 bg-background/70 p-3">
                        <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.14em] text-muted-foreground">
                          <Dumbbell className="size-3 text-primary" />
                          Último Entreno
                        </div>
                        <div className="min-h-0">
                          <p className="text-sm font-bold leading-tight text-foreground">
                            {lastWorkout.primary}
                          </p>
                          {lastWorkout.secondary ? (
                            <p className="mt-0.5 text-[11px] font-medium capitalize leading-snug text-muted-foreground">
                              {lastWorkout.secondary}
                            </p>
                          ) : null}
                        </div>
                      </div>
                      <div className="flex flex-col gap-1 rounded-2xl border border-border/60 bg-background/70 p-3">
                        <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.14em] text-muted-foreground">
                          <Calendar className="size-3 text-primary" />
                          Vencimiento
                        </div>
                        <p className="text-sm font-bold tabular-nums leading-tight text-foreground">
                          {client.membershipEnd
                            ? format(
                                parseLocalDate(client.membershipEnd),
                                "d MMM yyyy",
                                { locale: es },
                              )
                            : "Sin fecha"}
                        </p>
                        {client.latestPaidPeriodEnd ? (
                          <p className="mt-0.5 text-[11px] font-medium leading-snug text-muted-foreground">
                            Pago: hasta{" "}
                            {format(
                              parseLocalDate(client.latestPaidPeriodEnd),
                              "d MMM yyyy",
                              { locale: es },
                            )}
                          </p>
                        ) : null}
                      </div>
                    </div>

                    {client.membershipVsLastPaymentMismatch ? (
                      <div className="flex items-start gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-[11px] leading-snug text-amber-200">
                        <AlertTriangle
                          className="mt-0.5 size-3.5 shrink-0 text-amber-400"
                          aria-hidden
                        />
                        <span>
                          La fecha de la ficha y la del{" "}
                          <span className="font-semibold">último pago</span> no
                          coinciden. Actualiza el pago o la ficha.
                        </span>
                      </div>
                    ) : null}

                    <div className="flex items-center justify-between gap-2 border-t border-border/50 pt-3">
                      <div className="flex min-w-0 items-center gap-1.5 text-xs font-medium text-muted-foreground">
                        <Target className="size-3.5 shrink-0 text-primary" />
                        <span className="truncate">
                          {client.goal ? getGoalLabel(client.goal) : "Sin objetivo"}
                        </span>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        {client.userId && (
                          <Link
                            href={`/admin/messages?clientId=${client.userId}`}
                            aria-label={`Enviar mensaje a ${client.fullName}`}
                            className="inline-flex size-8 items-center justify-center rounded-xl border border-border/70 bg-background/70 text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
                          >
                            <MessageSquare className="size-3.5" />
                          </Link>
                        )}
                        <Link
                          href={`/admin/clients/${client.id}`}
                          className="inline-flex h-8 items-center gap-1 rounded-xl border border-primary/30 bg-primary/10 px-3 text-xs font-black text-primary transition-colors hover:bg-primary hover:text-primary-foreground"
                        >
                          <span>Ver ficha</span>
                          <ArrowRight className="size-3" />
                        </Link>
                      </div>
                    </div>

                    {client.status === "pending" && (
                      <div className="flex items-center gap-2 p-2 rounded-lg bg-primary/5 text-[11px] text-primary border border-primary/10">
                        <AlertTriangle className="size-3.5 shrink-0" />
                        <span>
                          Pendiente de que el usuario complete su registro
                        </span>
                      </div>
                    )}
                    {client.status === "pending_payment" && (
                      <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-amber-500/10 text-[11px] text-amber-700 dark:text-amber-300 border border-amber-500/25">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <AlertTriangle className="size-3.5 shrink-0 text-amber-500" />
                          <span className="font-semibold">
                            Falta confirmar pago para activar
                          </span>
                        </div>
                        <Link
                          href={`/admin/payments/new?clientId=${client.id}`}
                          className="inline-flex items-center gap-1 font-bold text-amber-600 dark:text-amber-400 hover:underline shrink-0"
                        >
                          <CreditCard className="size-3.5" />
                          Registrar pago →
                        </Link>
                      </div>
                    )}
                  </CardContent>
                </AdminCardWithActions>
              );
            })
          )}
        </div>
      </div>

      <AlertDialog
        open={!!deleteId}
        onOpenChange={(o) => !o && setDeleteId(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar asesorado?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta acción no se puede deshacer. Se eliminarán todos los datos
              asociados al cliente (sesiones, medidas, fotos, notas).
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                handleDelete();
              }}
              disabled={isDeleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isDeleting ? "Eliminando..." : "Eliminar"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
