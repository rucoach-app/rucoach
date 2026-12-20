"use client";

import { useState } from "react";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AlertTriangle, ChevronDown, Clock, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";

export type AttentionClientItem = {
  id: string;
  full_name: string;
  daysLeft: number | null;
  isPendingPayment: boolean;
  isExpired: boolean;
  isExpiringSoon: boolean;
};

export function AttentionClientsPanel({
  clients,
}: {
  clients: AttentionClientItem[];
}) {
  const [open, setOpen] = useState(false);

  if (clients.length === 0) return null;

  const pendingCount = clients.filter((c) => c.isPendingPayment).length;
  const expiredCount = clients.filter((c) => c.isExpired).length;
  const soonCount = clients.filter((c) => c.isExpiringSoon).length;

  return (
    <Card className="overflow-hidden rounded-3xl border-destructive/35 bg-card shadow-md">
      <CardContent className="p-4 sm:p-5">
        <div className="flex flex-col gap-3.5">
          {/* Header clicable para ocultar / ver la lista */}
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            className="flex w-full items-center justify-between gap-3 text-left focus-visible:outline-none"
          >
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-destructive/30 bg-destructive/12 text-destructive">
                <AlertTriangle className="size-4.5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-sm font-black tracking-tight text-foreground sm:text-base">
                    Activaciones y Renovaciones ({clients.length})
                  </h2>
                </div>
                <p className="mt-0.5 text-xs font-medium text-muted-foreground">
                  {[
                    pendingCount > 0
                      ? `${pendingCount} por activar`
                      : null,
                    expiredCount > 0
                      ? `${expiredCount} vencida${expiredCount === 1 ? "" : "s"}`
                      : null,
                    soonCount > 0
                      ? `${soonCount} por vencer`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
            </div>

            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-border/70 bg-background/70 px-3 py-1.5 text-xs font-bold text-foreground transition-colors hover:border-primary/40 hover:text-primary">
              <span>{open ? "Ocultar" : "Ver lista"}</span>
              <ChevronDown
                className={cn(
                  "size-3.5 transition-transform duration-200",
                  open && "rotate-180",
                )}
              />
            </span>
          </button>

          {/* Lista colapsable — nunca desborda botones en 320px/390px/768px */}
          {open && (
            <div className="grid grid-cols-1 gap-2.5 border-t border-border/50 pt-3.5 lg:grid-cols-2 xl:grid-cols-3">
              {clients.map((client) => {
                const days = client.daysLeft ?? 0;
                return (
                  <div
                    key={client.id}
                    className="flex min-w-0 flex-col justify-between gap-3 rounded-2xl border border-border/60 bg-background/70 p-3.5 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-foreground">
                        {client.full_name}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        {client.isPendingPayment ? (
                          <Badge
                            variant="outline"
                            className="border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-400"
                          >
                            Nuevo · Falta 1er pago
                          </Badge>
                        ) : client.isExpired ? (
                          <Badge
                            variant="outline"
                            className="border-destructive/35 bg-destructive/12 px-2 py-0.5 text-[10px] font-bold text-destructive"
                          >
                            Vencida
                            {days < 0 ? ` hace ${Math.abs(days)}d` : ""}
                          </Badge>
                        ) : (
                          <Badge
                            variant="outline"
                            className="border-warning/40 bg-warning/15 px-2 py-0.5 text-[10px] font-bold text-warning-foreground"
                          >
                            <Clock className="mr-1 size-2.5" />
                            Vence en {days}d
                          </Badge>
                        )}
                      </div>
                    </div>

                    <Button
                      asChild
                      size="sm"
                      className="h-11 w-full shrink-0 rounded-xl px-3 text-xs font-black sm:h-9 sm:w-auto"
                    >
                      <Link href={`/admin/payments/new?clientId=${client.id}`}>
                        <RefreshCw className="mr-1.5 size-3.5" />
                        {client.isPendingPayment ? "Activar / Pagar" : "Renovar"}
                      </Link>
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
