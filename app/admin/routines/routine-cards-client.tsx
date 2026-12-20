"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
import {
  AdminCardWithActions,
  AdminCardHeaderWithActions,
  type AdminCardMenuSection,
} from "@/components/admin/admin-card-with-actions";
import {
  AssignRoutineModal,
  type AssignableClientItem,
} from "@/components/admin/routines/assign-routine-modal";
import {
  Eye,
  Edit2,
  Trash2,
  Search,
  Dumbbell,
  Copy,
  UserPlus,
  Users,
  Loader2,
} from "lucide-react";
import { cloneRoutine, deleteRoutine } from "@/app/actions/routine-builder";
import {
  getGoalLabel,
  getLevelLabel,
  normalizeRoutineLevel,
} from "@/lib/constants";
import { toast } from "sonner";

export type RoutineCardItem = {
  id: string;
  name: string;
  description: string | null;
  goal: string | null;
  level: string | null;
  duration_weeks: number | null;
  days_per_week: number | null;
  routine_days?: {
    id: string;
    is_rest_day?: boolean | null;
    routine_exercises?: { id: string | number }[] | null;
  }[];
  active_clients_count?: number;
};

interface RoutineCardsClientProps {
  routines: RoutineCardItem[];
  clients?: AssignableClientItem[];
}

export function RoutineCardsClient({
  routines: initialRoutines,
  clients = [],
}: RoutineCardsClientProps) {
  const router = useRouter();
  const [routines, setRoutines] = useState(initialRoutines);
  const [search, setSearch] = useState("");
  const [levelFilter, setLevelFilter] = useState("all");
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleteName, setDeleteName] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const [cloningId, setCloningId] = useState<string | null>(null);
  const [assignTarget, setAssignTarget] = useState<{
    id: string;
    name: string;
  } | null>(null);

  useEffect(() => {
    setRoutines(initialRoutines);
  }, [initialRoutines]);

  const filteredRoutines = useMemo(() => {
    return routines.filter((r) => {
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q ||
        r.name.toLowerCase().includes(q) ||
        r.description?.toLowerCase().includes(q) ||
        (r.goal && getGoalLabel(r.goal).toLowerCase().includes(q));
      if (!matchesSearch) return false;
      if (levelFilter === "all") return true;
      return normalizeRoutineLevel(r.level) === levelFilter;
    });
  }, [routines, search, levelFilter]);

  const handleClone = async (routineId: string) => {
    if (cloningId) return;
    setCloningId(routineId);
    try {
      const result = await cloneRoutine(routineId);
      if (result.success) {
        toast.success(`Rutina duplicada: "${result.name}"`);
        router.refresh();
      } else {
        toast.error(result.error || "No se pudo duplicar la rutina");
      }
    } catch {
      toast.error("No se pudo duplicar la rutina. Intenta de nuevo.");
    } finally {
      setCloningId(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    setIsDeleting(true);
    try {
      const result = await deleteRoutine(deleteId);
      if (result.success) {
        setRoutines(routines.filter((r) => r.id !== deleteId));
        toast.success("Rutina eliminada correctamente");
        setDeleteId(null);
        router.refresh();
      } else {
        toast.error(result.error || "No se pudo eliminar la rutina");
      }
    } catch {
      toast.error("No se pudo eliminar la rutina. Intenta de nuevo.");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <>
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 lg:max-w-sm">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 z-10 size-4 text-muted-foreground" />
            <Input
              placeholder="Buscar rutina por nombre u objetivo..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-11 rounded-2xl border-border/80 bg-card pl-10 text-base shadow-sm focus-visible:ring-primary/25 md:text-sm"
            />
          </div>
          <Tabs
            value={levelFilter}
            onValueChange={setLevelFilter}
            className="w-full sm:w-auto"
          >
            <TabsList className="grid h-auto w-full grid-cols-2 gap-1 rounded-2xl border border-border/70 bg-card p-1 shadow-sm sm:inline-flex sm:h-11 sm:w-auto sm:gap-0">
              <TabsTrigger
                value="all"
                className="rounded-xl px-3 py-1.5 text-xs font-bold sm:flex-none sm:shrink-0 sm:text-sm data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-sm"
              >
                Todas
              </TabsTrigger>
              <TabsTrigger
                value="beginner"
                className="rounded-xl px-3 py-1.5 text-xs font-bold sm:flex-none sm:shrink-0 sm:text-sm data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-sm"
              >
                Principiante
              </TabsTrigger>
              <TabsTrigger
                value="intermediate"
                className="rounded-xl px-3 py-1.5 text-xs font-bold sm:flex-none sm:shrink-0 sm:text-sm data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-sm"
              >
                Intermedio
              </TabsTrigger>
              <TabsTrigger
                value="advanced"
                className="rounded-xl px-3 py-1.5 text-xs font-bold sm:flex-none sm:shrink-0 sm:text-sm data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-sm"
              >
                Avanzado
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        {filteredRoutines.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border/60 bg-card/40 py-12 text-center">
            <Dumbbell className="size-8 text-muted-foreground/50" />
            <p className="text-sm font-medium text-muted-foreground">
              No se encontraron rutinas con los filtros actuales.
            </p>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:gap-6">
            {filteredRoutines.map((routine) => {
              const configuredDays = routine.routine_days ?? [];
              const hasConfiguredDays = configuredDays.length > 0;
              const trainingDaysFromConfig = configuredDays.filter(
                (day) => !day.is_rest_day,
              ).length;
              const daysPerWeek = hasConfiguredDays
                ? trainingDaysFromConfig
                : (routine.days_per_week ?? 0);
              const totalExercises = configuredDays.reduce(
                (acc, day) =>
                  acc +
                  (day.is_rest_day ? 0 : (day.routine_exercises?.length ?? 0)),
                0,
              );
              const activeClientsCount = routine.active_clients_count ?? 0;
              const durationWeeks = routine.duration_weeks ?? 0;
              const intensity = Math.min(
                100,
                Math.round((daysPerWeek / 7) * 100),
              );
              const volumeLabel =
                daysPerWeek >= 6
                  ? "Alta frecuencia"
                  : daysPerWeek >= 4
                    ? "Frecuencia media"
                    : "Frecuencia baja";

              const menuSections: AdminCardMenuSection[] = [
                {
                  items: [
                    {
                      label: "Ver detalle",
                      icon: <Eye className="mr-2 size-4" />,
                      href: `/admin/routines/${routine.id}`,
                    },
                    {
                      label: "Editar en Builder",
                      icon: <Edit2 className="mr-2 size-4" />,
                      href: `/admin/routines/${routine.id}/edit`,
                    },
                    {
                      label: "Asignar a asesorado",
                      icon: <UserPlus className="mr-2 size-4" />,
                      onClick: () =>
                        setAssignTarget({
                          id: routine.id,
                          name: routine.name,
                        }),
                    },
                    {
                      label:
                        cloningId === routine.id
                          ? "Duplicando..."
                          : "Duplicar rutina",
                      icon:
                        cloningId === routine.id ? (
                          <Loader2 className="mr-2 size-4 animate-spin" />
                        ) : (
                          <Copy className="mr-2 size-4" />
                        ),
                      onClick: () => handleClone(routine.id),
                    },
                  ],
                },
                {
                  separatorBefore: true,
                  items: [
                    {
                      label: "Eliminar",
                      icon: <Trash2 className="mr-2 size-4" />,
                      onClick: () => {
                        setDeleteId(routine.id);
                        setDeleteName(routine.name);
                      },
                      variant: "destructive" as const,
                    },
                  ],
                },
              ];

              return (
                <AdminCardWithActions
                  key={routine.id}
                  menuSections={menuSections}
                  className="h-full"
                  cardClassName="group flex h-full flex-col overflow-hidden rounded-3xl border border-border/80 bg-card shadow-md transition-all hover:border-primary/40"
                >
                  <AdminCardHeaderWithActions menuSections={menuSections}>
                    <div className="flex flex-col gap-3">
                      <Link
                        href={`/admin/routines/${routine.id}`}
                        className="text-[1.35rem] font-bold leading-tight tracking-tight text-foreground transition-colors group-hover:text-primary hover:underline"
                      >
                        {routine.name}
                      </Link>
                      <div className="flex flex-wrap items-center gap-2 mt-0.5">
                        <Badge
                          variant="secondary"
                          className="px-2.5 py-0.5 rounded-full font-medium bg-secondary/70 text-secondary-foreground border-transparent"
                        >
                          {volumeLabel}
                        </Badge>
                        <Badge
                          variant="outline"
                          className="px-2.5 py-0.5 rounded-full font-medium border-border/60 text-muted-foreground bg-background/50"
                        >
                          {routine.goal
                            ? getGoalLabel(routine.goal)
                            : "Objetivo libre"}
                        </Badge>
                        {activeClientsCount > 0 && (
                          <Badge
                            variant="outline"
                            className="px-2.5 py-0.5 rounded-full font-semibold border-primary/30 bg-primary/10 text-primary"
                          >
                            <Users className="mr-1 size-3" />
                            {activeClientsCount} asesorado
                            {activeClientsCount !== 1 ? "s" : ""}
                          </Badge>
                        )}
                      </div>
                    </div>
                  </AdminCardHeaderWithActions>
                  <CardContent className="flex flex-1 flex-col p-5 pt-3">
                    <div className="flex flex-1 flex-col gap-5">
                      {routine.description ? (
                        <p className="text-[13px] leading-relaxed text-muted-foreground line-clamp-2">
                          {routine.description}
                        </p>
                      ) : (
                        <p className="text-[13px] leading-relaxed text-muted-foreground/60 italic">
                          Sin descripción adicional.
                        </p>
                      )}
                      <div className="flex flex-col gap-2.5 text-sm">
                        <div className="flex justify-between items-center border-b border-border/30 pb-2">
                          <span className="text-muted-foreground font-medium">
                            Nivel
                          </span>
                          <span className="font-semibold text-foreground/90">
                            {getLevelLabel(routine.level)}
                          </span>
                        </div>
                        <div className="flex justify-between items-center border-b border-border/30 pb-2">
                          <span className="text-muted-foreground font-medium">
                            Duración
                          </span>
                          <span className="font-semibold text-foreground/90">
                            {durationWeeks || "-"} semanas
                          </span>
                        </div>
                        <div className="flex justify-between items-center border-b border-border/30 pb-2">
                          <span className="text-muted-foreground font-medium">
                            Días/semana
                          </span>
                          <span className="font-semibold text-foreground/90">
                            {daysPerWeek} días
                          </span>
                        </div>
                        <div className="flex justify-between items-center pb-1">
                          <span className="text-muted-foreground font-medium">
                            Ejercicios totales
                          </span>
                          <span className="font-semibold text-foreground/90">
                            {totalExercises}
                          </span>
                        </div>
                      </div>
                      <div className="mt-auto flex flex-col gap-2.5 rounded-2xl border border-border/60 bg-background/70 p-4">
                        <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-[0.14em] text-muted-foreground">
                          <span>Carga semanal</span>
                          <span className="tabular-nums text-primary">{intensity}%</span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-muted/60">
                          <div
                            className="h-full rounded-full bg-primary shadow-xs shadow-primary/30"
                            style={{ width: `${Math.max(intensity, 8)}%` }}
                          />
                        </div>
                        <p className="text-[11px] font-medium leading-snug text-muted-foreground">
                          Carga estimada por frecuencia para planificación
                          semanal.
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </AdminCardWithActions>
              );
            })}
          </div>
        )}
      </div>

      <AssignRoutineModal
        open={Boolean(assignTarget)}
        onOpenChange={(open) => {
          if (!open) setAssignTarget(null);
        }}
        routineId={assignTarget?.id ?? null}
        routineName={assignTarget?.name ?? ""}
        clients={clients}
      />

      <AlertDialog
        open={!!deleteId}
        onOpenChange={(o) => !o && setDeleteId(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar rutina?</AlertDialogTitle>
            <AlertDialogDescription>
              Se eliminará &quot;{deleteName}&quot; junto con todos sus días y
              ejercicios configurados. Esta acción no se puede deshacer. Nota: no
              podrás eliminar una rutina si está asignada a clientes o tiene
              sesiones registradas.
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
    </>
  );
}

export default RoutineCardsClient;

