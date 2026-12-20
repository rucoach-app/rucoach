"use client";

import { useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { CreditCard, Edit2, Plus, CalendarClock, Trash2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  type MembershipPlanRecord,
  deleteMembershipPlan,
  toggleMembershipPlanActive,
  upsertMembershipPlan,
} from "@/app/actions/gym-settings";

interface MembershipPlansSettingsProps {
  initialPlans: MembershipPlanRecord[];
  currency?: string;
}

export function MembershipPlansSettings({
  initialPlans,
  currency = "MXN",
}: MembershipPlansSettingsProps) {
  const [plans, setPlans] = useState<MembershipPlanRecord[]>(initialPlans);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<MembershipPlanRecord | null>(
    null,
  );
  const [name, setName] = useState("");
  const [price, setPrice] = useState<string>("800");
  const [durationDays, setDurationDays] = useState<string>("30");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [planToDelete, setPlanToDelete] = useState<MembershipPlanRecord | null>(
    null,
  );
  const [deleting, setDeleting] = useState(false);

  const openCreateDialog = () => {
    setEditingPlan(null);
    setName("");
    setPrice("800");
    setDurationDays("30");
    setDescription("");
    setDialogOpen(true);
  };

  const openEditDialog = (plan: MembershipPlanRecord) => {
    setEditingPlan(plan);
    setName(plan.name);
    setPrice(String(plan.price));
    setDurationDays(String(plan.duration_days));
    setDescription(plan.description || "");
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!name.trim()) {
      toast.error("Ingresa un nombre para el plan");
      return;
    }

    setSaving(true);
    try {
      const res = await upsertMembershipPlan({
        id: editingPlan?.id,
        name: name.trim(),
        price: Number(price) || 0,
        duration_days: Number(durationDays) || 30,
        description: description.trim() || null,
        is_active: editingPlan ? editingPlan.is_active : true,
      });

      if (!res.success || !res.plan) {
        toast.error(res.error || "No se pudo guardar el plan");
        return;
      }

      const saved = res.plan;
      setPlans((prev) => {
        const exists = prev.some((p) => p.id === saved.id);
        if (exists) {
          return prev.map((p) => (p.id === saved.id ? saved : p));
        }
        return [...prev, saved].sort((a, b) => a.price - b.price);
      });

      setDialogOpen(false);
      toast.success(
        editingPlan ? "Plan actualizado correctamente" : "Nuevo plan creado",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (plan: MembershipPlanRecord, next: boolean) => {
    setTogglingId(plan.id);
    try {
      const res = await toggleMembershipPlanActive(plan.id, next);
      if (!res.success) {
        toast.error(res.error || "No se pudo cambiar el estado del plan");
        return;
      }
      setPlans((prev) =>
        prev.map((p) => (p.id === plan.id ? { ...p, is_active: next } : p)),
      );
      toast.success(
        next ? `"${plan.name}" activado` : `"${plan.name}" archivado`,
      );
    } finally {
      setTogglingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!planToDelete) return;
    setDeleting(true);
    try {
      const res = await deleteMembershipPlan(planToDelete.id);
      if (!res.success) {
        toast.error(res.error || "No se pudo eliminar el plan");
        return;
      }
      setPlans((prev) => prev.filter((p) => p.id !== planToDelete.id));
      toast.success(`Plan "${planToDelete.name}" eliminado`);
      setPlanToDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  const formatMoney = (amount: number) =>
    new Intl.NumberFormat("es-MX", {
      style: "currency",
      currency: currency || "MXN",
      maximumFractionDigits: 0,
    }).format(amount);

  return (
    <Card className="min-w-0 overflow-hidden rounded-3xl border-border/80 bg-card shadow-md">
      <CardHeader className="flex flex-col justify-between gap-4 px-4 sm:flex-row sm:items-center sm:px-6">
        <div className="min-w-0 space-y-1">
          <CardTitle className="flex items-center gap-2 text-base font-black tracking-tight sm:text-lg">
            <CreditCard className="size-5 shrink-0 text-primary" />
            <span className="truncate">Planes de Asesoría y Tarifas</span>
          </CardTitle>
          <CardDescription className="text-xs sm:text-sm">
            Configura los paquetes que aparecen al registrar cobros o dar de alta a tus asesorados.
          </CardDescription>
        </div>
        <Button
          type="button"
          onClick={openCreateDialog}
          className="h-10 w-full shrink-0 gap-1.5 rounded-xl font-bold sm:w-auto"
        >
          <Plus className="size-4" />
          Nuevo plan
        </Button>
      </CardHeader>

      <CardContent className="px-4 sm:px-6">
        {plans.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border/60 bg-background/50 p-8 text-center">
            <CreditCard className="size-8 text-muted-foreground/50 mb-2" />
            <p className="text-sm font-bold text-foreground">
              Aún no tienes planes configurados
            </p>
            <p className="mt-1 max-w-sm text-xs text-muted-foreground">
              Crea tus planes (Mensual, Trimestral, Semestral, Anual) para agilizar el registro de pagos y fechas de vencimiento.
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={openCreateDialog}
              className="mt-4 rounded-xl"
            >
              <Plus className="mr-1.5 size-4" />
              Crear primer plan
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
            {plans.map((plan) => (
              <div
                key={plan.id}
                className={`flex min-w-0 flex-col justify-between gap-4 overflow-hidden rounded-2xl border p-3.5 transition-all sm:p-4 ${
                  plan.is_active
                    ? "border-border/70 bg-background/70"
                    : "border-border/40 bg-background/40 opacity-65"
                }`}
              >
                <div className="min-w-0 space-y-2">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="truncate text-base font-bold text-foreground">
                          {plan.name}
                        </h3>
                        <Badge
                          variant={plan.is_active ? "secondary" : "outline"}
                          className="shrink-0 text-[10px] font-bold"
                        >
                          {plan.is_active ? "Activo" : "Inactivo"}
                        </Badge>
                      </div>
                      <div className="mt-1 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                        <CalendarClock className="size-3.5 shrink-0 text-primary" />
                        <span>{plan.duration_days} días de vigencia</span>
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <span className="text-lg font-black tabular-nums text-primary sm:text-xl">
                        {formatMoney(plan.price)}
                      </span>
                    </div>
                  </div>
                  {plan.description ? (
                    <p className="text-xs leading-relaxed text-muted-foreground break-words">
                      {plan.description}
                    </p>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/40 pt-3">
                  <div className="flex min-w-0 items-center gap-2">
                    <Switch
                      checked={plan.is_active}
                      disabled={togglingId === plan.id}
                      onCheckedChange={(checked) =>
                        handleToggleActive(plan, checked)
                      }
                      aria-label={`Activar o desactivar plan ${plan.name}`}
                    />
                    <span className="truncate text-xs text-muted-foreground">
                      Disponible
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => openEditDialog(plan)}
                      className="h-8 gap-1.5 rounded-lg px-2.5 text-xs font-semibold"
                    >
                      <Edit2 className="size-3.5" />
                      Editar
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => setPlanToDelete(plan)}
                      className="size-8 rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                      aria-label={`Eliminar plan ${plan.name}`}
                      title="Eliminar plan"
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md rounded-3xl">
          <DialogHeader>
            <DialogTitle className="text-lg font-black">
              {editingPlan ? "Editar plan de asesoría" : "Nuevo plan de asesoría"}
            </DialogTitle>
            <DialogDescription>
              Define el nombre, precio y días de vigencia que se aplicarán automáticamente al registrar un pago.
            </DialogDescription>
          </DialogHeader>

          <FieldGroup className="py-2">
            <Field>
              <FieldLabel>Nombre del plan</FieldLabel>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ej. Plan Mensual Online"
                className="rounded-xl"
              />
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field>
                <FieldLabel>Precio ({currency})</FieldLabel>
                <Input
                  type="number"
                  min={0}
                  step="50"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className="rounded-xl"
                />
              </Field>
              <Field>
                <FieldLabel>Duración (días)</FieldLabel>
                <Input
                  type="number"
                  min={1}
                  max={730}
                  value={durationDays}
                  onChange={(e) => setDurationDays(e.target.value)}
                  className="rounded-xl"
                />
              </Field>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[
                { label: "Mensual (30d)", days: "30" },
                { label: "Trimestral (90d)", days: "90" },
                { label: "Semestral (180d)", days: "180" },
                { label: "Anual (365d)", days: "365" },
              ].map((preset) => (
                <button
                  key={preset.days}
                  type="button"
                  onClick={() => setDurationDays(preset.days)}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    durationDays === preset.days
                      ? "border-primary bg-primary/15 text-primary"
                      : "border-border/60 bg-muted/20 text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <Field>
              <FieldLabel>Descripción (opcional)</FieldLabel>
              <Textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Ej. Incluye rutina personalizada, revisión quincenal y soporte por chat."
                className="min-h-[72px] rounded-xl text-sm"
              />
            </Field>
          </FieldGroup>

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDialogOpen(false)}
              disabled={saving}
              className="rounded-xl"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="rounded-xl font-bold"
            >
              {saving ? "Guardando…" : "Guardar plan"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={Boolean(planToDelete)}
        onOpenChange={(open) => {
          if (!open && !deleting) setPlanToDelete(null);
        }}
      >
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar plan de asesoría?</AlertDialogTitle>
            <AlertDialogDescription>
              Estás por eliminar el plan{" "}
              <span className="font-semibold text-foreground">
                {planToDelete?.name}
              </span>
              . Los cobros anteriores registrados no se verán afectados, pero este paquete ya no aparecerá al registrar nuevos pagos.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting} className="rounded-xl">
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                handleConfirmDelete();
              }}
              disabled={deleting}
              className="rounded-xl bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleting ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" />
                  Eliminando…
                </>
              ) : (
                "Sí, eliminar"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}

