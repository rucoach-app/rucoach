"use client";

import type { ReactNode } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dumbbell, LayoutGrid, Sparkles } from "lucide-react";

export function AchievementsHubTabs({
  overviewSlot,
  strengthSlot,
  catalogSlot,
  unlockedCount,
  totalCount,
}: {
  overviewSlot: ReactNode;
  strengthSlot: ReactNode;
  catalogSlot: ReactNode;
  unlockedCount: number;
  totalCount: number;
}) {
  return (
    <Tabs defaultValue="overview" className="flex w-full min-w-0 flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <TabsList className="grid h-auto w-full grid-cols-3 rounded-2xl border border-border/70 bg-card p-1 shadow-sm sm:inline-flex sm:w-fit">
          <TabsTrigger
            value="overview"
            className="gap-1.5 rounded-xl px-2.5 py-2.5 text-xs font-black tracking-tight sm:flex-none sm:shrink-0 sm:px-4 sm:text-sm data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-sm"
          >
            <Sparkles className="size-3.5 shrink-0 sm:size-4" />
            <span>Resumen</span>
          </TabsTrigger>
          <TabsTrigger
            value="strength"
            className="gap-1.5 rounded-xl px-2.5 py-2.5 text-xs font-black tracking-tight sm:flex-none sm:shrink-0 sm:px-4 sm:text-sm data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-sm"
          >
            <Dumbbell className="size-3.5 shrink-0 sm:size-4" />
            <span>Fuerza</span>
          </TabsTrigger>
          <TabsTrigger
            value="catalog"
            className="gap-1.5 rounded-xl px-2.5 py-2.5 text-xs font-black tracking-tight sm:flex-none sm:shrink-0 sm:px-4 sm:text-sm data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-sm"
          >
            <LayoutGrid className="size-3.5 shrink-0 sm:size-4" />
            <span>Catálogo</span>
            <span className="hidden rounded-md bg-background/20 px-1.5 py-0.5 text-[10px] font-bold tabular-nums sm:inline">
              {unlockedCount}/{totalCount}
            </span>
          </TabsTrigger>
        </TabsList>
      </div>

      <TabsContent value="overview" className="mt-0 flex flex-col gap-6 focus-visible:outline-none">
        {overviewSlot}
      </TabsContent>

      <TabsContent value="strength" className="mt-0 flex flex-col gap-6 focus-visible:outline-none">
        {strengthSlot}
      </TabsContent>

      <TabsContent value="catalog" className="mt-0 flex flex-col gap-6 focus-visible:outline-none">
        {catalogSlot}
      </TabsContent>
    </Tabs>
  );
}
