'use client'

import { useMemo, useEffect, useState } from 'react'
import { useTheme } from 'next-themes'
import Image from 'next/image'
import Link from 'next/link'
import { useLayoutBasePath } from '@/hooks/use-layout-base-path'
import {
  Users,
  Dumbbell,
  CreditCard,
  Settings,
  LayoutDashboard,
  LogOut,
  Layers,
  Ticket,
  MessageCircle,
  Library,
  Moon,
  Sun,
  Download,
} from 'lucide-react'
import { isRunningStandalone, openPWAInstallPrompt } from '@/components/pwa-install-cta'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  SidebarTrigger,
  useSidebar,
} from '@/components/ui/sidebar'
import { cn } from '@/lib/utils'

const menuGroups = [
  {
    title: 'Operación',
    items: [
      { label: 'Dashboard', href: '/admin/dashboard', icon: LayoutDashboard },
      { label: 'Gestionar Asesorados', href: '/admin/clients', icon: Users },
      { label: 'Mensajes', href: '/admin/messages', icon: MessageCircle },
    ],
  },
  {
    title: 'Entrenamiento',
    items: [
      { label: 'Rutinas', href: '/admin/routines', icon: Dumbbell },
      { label: 'Builder', href: '/admin/routines/builder', icon: Layers },
      { label: 'Ejercicios', href: '/admin/exercises', icon: Library },
    ],
  },
  {
    title: 'Administración',
    items: [
      { label: 'Pagos / Asesorías', href: '/admin/payments', icon: CreditCard },
      { label: 'Invitaciones', href: '/admin/invitations', icon: Ticket },
      { label: 'Configuración', href: '/admin/settings', icon: Settings },
    ],
  },
]

const menuItems = menuGroups.flatMap((group) => group.items)

/** Longest href wins so /admin/routines/builder activates Builder, not Rutinas. */
function activeMenuHref(path: string): string | null {
  if (!path) return null
  const ordered = [...menuItems].sort((a, b) => b.href.length - a.href.length)
  for (const item of ordered) {
    if (path === item.href) return item.href
    if (item.href === '/admin/dashboard') continue
    if (path.startsWith(`${item.href}/`)) return item.href
  }
  return null
}

export function AdminSidebar() {
  const path = useLayoutBasePath('/admin')
  const { theme, setTheme } = useTheme()
  const { isMobile, setOpenMobile } = useSidebar()
  const activeHref = useMemo(() => activeMenuHref(path), [path])
  const [mounted, setMounted] = useState(false)
  const [standalone, setStandalone] = useState(true)

  useEffect(() => {
    setMounted(true)
    setStandalone(isRunningStandalone())
    const onInstalled = () => setStandalone(true)
    window.addEventListener('rucoach:pwa-installed', onInstalled)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.removeEventListener('rucoach:pwa-installed', onInstalled)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  const handleNavClick = () => {
    if (isMobile) {
      setOpenMobile(false)
    }
  }

  return (
    <Sidebar side="left" collapsible="icon">
      <div
        aria-hidden="true"
        className="ios-status-bar-cap h-(--inset-top) w-full shrink-0 bg-sidebar/95"
      />
      <SidebarHeader className="relative overflow-hidden border-b border-sidebar-border/60 flex flex-row items-center px-3.5 py-0 group-data-[collapsible=icon]:px-0 group-data-[collapsible=icon]:justify-center shrink-0 bg-sidebar/95 backdrop-blur-xl">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-12 -right-12 size-32 rounded-full bg-[radial-gradient(circle,color-mix(in_oklch,var(--primary)_18%,transparent)_0%,transparent_70%)] group-data-[collapsible=icon]:hidden"
        />
        <div className="relative z-10 flex items-center justify-between w-full gap-2.5 group-data-[collapsible=icon]:justify-center min-h-[58px] sm:min-h-[82px] py-2 sm:py-0">
          <Link
            href="/admin/dashboard"
            onClick={handleNavClick}
            className="flex items-center gap-3 transition-opacity duration-300 group-data-[collapsible=icon]:opacity-0 group-data-[collapsible=icon]:hidden h-full min-w-0"
          >
            <div className="size-10 rounded-xl overflow-hidden flex items-center justify-center shrink-0 border border-primary/35 shadow-sm shadow-primary/15 bg-black">
              <Image
                src="/android-chrome-192x192.png"
                alt="RU Coach"
                width={40}
                height={40}
                className="size-full object-contain"
              />
            </div>
            <div className="min-w-0 flex-1 flex flex-col justify-center">
              <span className="font-black text-base tracking-tight leading-none text-foreground truncate">
                RU Coach
              </span>
              <p className="text-[10px] text-primary/90 truncate mt-1 font-bold uppercase tracking-[0.16em] leading-none">
                Coach Panel
              </p>
            </div>
          </Link>
          <SidebarTrigger className="shrink-0 size-10 md:size-8 rounded-xl border border-transparent hover:border-border/70 hover:bg-sidebar-accent/70 transition-all active:scale-95" />
        </div>
      </SidebarHeader>

      <SidebarContent className="px-1.5 py-3 gap-2">
        {menuGroups.map((group) => (
          <SidebarGroup key={group.title} className="py-1 px-1.5">
            <SidebarGroupLabel className="h-6 px-2.5 text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground/55">
              {group.title}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu className="gap-1">
                {group.items.map((item) => {
                  const Icon = item.icon
                  const isActive = activeHref === item.href
                  return (
                    <SidebarMenuItem key={item.href}>
                      <SidebarMenuButton
                        asChild
                        isActive={isActive}
                        tooltip={item.label}
                        className="h-10 rounded-xl px-2.5"
                      >
                        <Link
                          href={item.href}
                          prefetch={true}
                          onClick={handleNavClick}
                          className={cn(
                            'relative transition-all duration-150',
                            isActive
                              ? 'bg-primary/14 text-primary ring-1 ring-primary/25 hover:bg-primary/18 hover:text-primary font-bold shadow-2xs'
                              : 'text-sidebar-foreground/80 hover:bg-sidebar-accent/70 hover:text-foreground font-medium',
                          )}
                        >
                          {isActive && (
                            <span
                              aria-hidden="true"
                              className="absolute left-0 top-1/2 -translate-y-1/2 h-5 w-1 rounded-r-full bg-primary group-data-[collapsible=icon]:hidden"
                            />
                          )}
                          <Icon
                            className={cn(
                              'size-4 shrink-0 transition-transform',
                              isActive ? 'text-primary scale-105' : 'text-muted-foreground',
                            )}
                            strokeWidth={isActive ? 2.3 : 2}
                          />
                          <span className="truncate">{item.label}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  )
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border/60 shrink-0 bg-sidebar/80 backdrop-blur-xl px-2.5 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom,0px))] flex flex-col justify-center">
        <SidebarMenu className="gap-1">
          {mounted && !standalone && (
            <SidebarMenuItem>
              <SidebarMenuButton
                onClick={() => {
                  handleNavClick()
                  openPWAInstallPrompt()
                }}
                tooltip="Instalar App"
                className="h-10 rounded-xl border border-primary/30 bg-primary/10 px-2.5 text-primary font-bold hover:bg-primary/18 hover:text-primary"
              >
                <Download className="size-4 shrink-0 text-primary transition-all group-data-[collapsible=icon]:scale-110" />
                <span>Instalar App</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          )}
          <SidebarMenuItem>
            <SidebarMenuButton
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              tooltip="Cambiar tema"
              className="h-9 rounded-xl px-2.5 text-sidebar-foreground/80 hover:bg-sidebar-accent/70 hover:text-foreground font-medium"
            >
              {!mounted ? (
                <Moon className="size-4 text-transparent transition-all group-data-[collapsible=icon]:scale-110" />
              ) : theme === 'dark' ? (
                <Sun className="size-4 text-primary transition-all group-data-[collapsible=icon]:scale-110" />
              ) : (
                <Moon className="size-4 text-muted-foreground transition-all group-data-[collapsible=icon]:scale-110" />
              )}
              <span>Tema {!mounted ? '' : theme === 'dark' ? 'Claro' : 'Oscuro'}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton
              asChild
              tooltip="Cerrar sesión"
              className="h-9 rounded-xl px-2.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 font-medium"
            >
              <Link href="/auth/logout" prefetch={false} onClick={handleNavClick}>
                <LogOut className="size-4 shrink-0 transition-all group-data-[collapsible=icon]:scale-110" />
                <span>Cerrar sesión</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
