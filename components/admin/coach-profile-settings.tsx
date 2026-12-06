'use client'

import Image from 'next/image'
import { useEffect, useRef, useState } from 'react'
import {
  Activity,
  Award,
  Bell,
  Camera,
  Download,
  Layers,
  Loader2,
  Lock,
  MessageCircle,
  Send,
  Users,
} from 'lucide-react'
import { toast } from 'sonner'

import { createClient } from '@/lib/supabase/client'
import { getR2PresignedUrl } from '@/app/actions/r2-storage'
import {
  savePushSubscription,
  removePushSubscription,
  sendTestPushNotification,
} from '@/app/actions/web-push'
import { urlBase64ToUint8Array } from '@/lib/utils/web-push'
import {
  detectPWAPlatform,
  isRunningStandalone,
  openPWAInstallPrompt,
} from '@/components/pwa-install-cta'
import { R2_PUBLIC_URL } from '@/lib/constants'
import { Input } from '@/components/ui/input'
import { PasswordInput } from '@/components/ui/password-input'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { FieldGroup, Field, FieldLabel } from '@/components/ui/field'
import { cn } from '@/lib/utils'

const MAX_AVATAR_BYTES = 2 * 1024 * 1024

export function CoachProfileSettings({
  userId,
  userEmail = '',
  initialFullName,
  initialAvatarUrl,
  gymName = 'RU Coach',
  stats = { activeClients: 0, routines: 0, weeklySessions: 0 },
}: {
  userId: string
  userEmail?: string
  initialFullName?: string | null
  initialAvatarUrl?: string | null
  gymName?: string
  stats?: {
    activeClients: number
    routines: number
    weeklySessions: number
  }
}) {
  const supabase = createClient()
  const [fullName, setFullName] = useState(initialFullName ?? '')
  const [savedName, setSavedName] = useState(initialFullName ?? '')
  const [avatarUrl, setAvatarUrl] = useState(initialAvatarUrl ?? '')
  const [uploadingAvatar, setUploadingAvatar] = useState(false)
  const [saving, setSaving] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Push notifications, PWA & Password state
  const [pushSupported, setPushSupported] = useState(false)
  const [pushSubscribed, setPushSubscribed] = useState(false)
  const [pushLoading, setPushLoading] = useState(false)
  const [testingPush, setTestingPush] = useState(false)
  const [standalone, setStandalone] = useState(true)
  const [isIOSDevice, setIsIOSDevice] = useState(false)
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [changingPassword, setChangingPassword] = useState(false)

  useEffect(() => {
    setStandalone(isRunningStandalone())
    setIsIOSDevice(detectPWAPlatform().isIOS)
    if (
      typeof window !== 'undefined' &&
      'Notification' in window &&
      'serviceWorker' in navigator &&
      'PushManager' in window
    ) {
      setPushSupported(true)
      if (Notification.permission === 'granted') {
        navigator.serviceWorker
          .getRegistration()
          .then((reg) => reg?.pushManager.getSubscription())
          .then((sub) => {
            setPushSubscribed(Boolean(sub))
          })
          .catch(() => {})
      }
    }
  }, [])

  const handleTogglePush = async (checked: boolean) => {
    if (!pushSupported) {
      toast.error('Tu navegador no soporta notificaciones Push.')
      return
    }

    setPushLoading(true)
    try {
      if (checked) {
        const perm = await Notification.requestPermission()
        if (perm !== 'granted') {
          toast.error('Permiso de notificaciones denegado en el navegador.')
          setPushSubscribed(false)
          return
        }

        const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
        if (!vapidKey) {
          toast.error('Falta configurar la clave pública VAPID.')
          setPushSubscribed(false)
          return
        }

        const reg =
          (await navigator.serviceWorker.getRegistration()) ||
          (await navigator.serviceWorker.register('/sw.js', { scope: '/' }))
        const readyReg = reg.active ? reg : await navigator.serviceWorker.ready

        const subscription = await readyReg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidKey),
        })

        const res = await savePushSubscription(subscription.toJSON())
        if (!res.success) {
          toast.error(res.error || 'No se pudo guardar la suscripción Push.')
          setPushSubscribed(false)
          return
        }

        setPushSubscribed(true)
        toast.success('Notificaciones Push activadas en este dispositivo.')
      } else {
        const reg = await navigator.serviceWorker.getRegistration()
        const sub = await reg?.pushManager.getSubscription()
        if (sub) {
          const endpoint = sub.endpoint
          await sub.unsubscribe()
          await removePushSubscription(endpoint)
        }
        setPushSubscribed(false)
        toast.success('Notificaciones Push desactivadas en este dispositivo.')
      }
    } catch (err) {
      console.error('Error configurando notificaciones push:', err)
      toast.error('No se pudieron configurar las notificaciones Push.')
    } finally {
      setPushLoading(false)
    }
  }

  const handleTestPush = async () => {
    setTestingPush(true)
    try {
      const res = await sendTestPushNotification()
      if (!res.success) {
        toast.error(res.error || 'No se pudo enviar la notificación de prueba.')
        return
      }
      toast.success('Notificación de prueba enviada a tu dispositivo')
    } catch {
      toast.error('Error al enviar la notificación de prueba.')
    } finally {
      setTestingPush(false)
    }
  }

  const handleChangePassword = async () => {
    if (newPassword.length < 6) {
      toast.error('La nueva contraseña debe tener al menos 6 caracteres.')
      return
    }
    if (newPassword !== confirmPassword) {
      toast.error('Las contraseñas no coinciden.')
      return
    }

    setChangingPassword(true)
    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      })
      if (error) {
        toast.error(error.message || 'No se pudo actualizar la contraseña.')
        return
      }
      setNewPassword('')
      setConfirmPassword('')
      toast.success('¡Contraseña actualizada correctamente!')
    } catch {
      toast.error('Error inesperado al actualizar la contraseña.')
    } finally {
      setChangingPassword(false)
    }
  }

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    if (file.size > MAX_AVATAR_BYTES) {
      toast.error('La imagen supera 2 MB. Elige otra más pequeña.')
      return
    }

    setUploadingAvatar(true)
    try {
      const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg'
      const path = `avatars/${userId}/${Date.now()}.${ext}`
      const signedUrl = await getR2PresignedUrl(path, file.type || 'image/jpeg')

      const res = await fetch(signedUrl, {
        method: 'PUT',
        body: file,
        headers: { 'Content-Type': file.type || 'image/jpeg' },
      })

      if (!res.ok) {
        throw new Error('Error al subir imagen a R2')
      }

      const finalUrl = `${R2_PUBLIC_URL}/${path}`
      setAvatarUrl(finalUrl)

      const { error: updateError } = await supabase
        .from('profiles')
        .update({ avatar_url: finalUrl })
        .eq('id', userId)

      if (updateError) {
        toast.error('La imagen se subió pero no pudimos actualizar tu perfil.')
        return
      }

      toast.success('Foto de perfil actualizada')
    } catch (err) {
      console.error('Error uploading coach avatar:', err)
      toast.error('No pudimos subir la foto de perfil.')
    } finally {
      setUploadingAvatar(false)
    }
  }

  const handleSave = async () => {
    if (!fullName.trim()) {
      toast.error('Ingresa tu nombre completo.')
      return
    }
    setSaving(true)
    try {
      const { error } = await supabase
        .from('profiles')
        .update({
          full_name: fullName.trim(),
          avatar_url: avatarUrl.trim() || null,
        })
        .eq('id', userId)

      if (error) {
        toast.error('No pudimos guardar el perfil.')
        return
      }

      setSavedName(fullName.trim())
      toast.success('Perfil del coach actualizado')
    } finally {
      setSaving(false)
    }
  }

  const displayName = fullName.trim() || 'Head Coach'
  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('')
  const hasNameChanges = fullName.trim() !== savedName.trim()

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      {/* ─── HERO COACH BRAND CARD 2026 ─── */}
      <div className="relative overflow-hidden rounded-3xl border border-border/80 bg-card p-5 shadow-md sm:p-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 size-64 rounded-full bg-[radial-gradient(circle,color-mix(in_oklch,var(--primary)_20%,transparent)_0%,transparent_70%)]"
        />

        <div className="relative z-10 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          {/* Coach Identity + Direct Camera Upload */}
          <div className="flex min-w-0 items-center gap-4 sm:gap-5">
            <div className="relative shrink-0">
              <div className="relative size-[88px] overflow-hidden rounded-full border-2 border-primary/40 bg-muted shadow-lg shadow-primary/10 sm:size-[96px]">
                {avatarUrl ? (
                  <Image
                    src={avatarUrl}
                    alt={displayName}
                    fill
                    className="object-cover"
                    sizes="96px"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-xl font-black text-muted-foreground">
                    {initials || 'RU'}
                  </div>
                )}
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleAvatarUpload}
                disabled={uploadingAvatar}
                className="sr-only"
                id={`coach-avatar-${userId}`}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingAvatar}
                aria-label="Cambiar foto de perfil del coach"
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
                  <Award className="size-2.5" />
                  Head Coach
                </span>
                <Badge
                  variant="outline"
                  className={cn(
                    'rounded-full text-[10px] font-bold',
                    pushSubscribed
                      ? 'border-success/35 bg-success/15 text-success'
                      : 'border-border bg-muted/40 text-muted-foreground',
                  )}
                >
                  {pushSubscribed ? 'Alertas activas' : 'Alertas inactivas'}
                </Badge>
              </div>

              <h2 className="mt-1.5 truncate text-xl font-black tracking-tight text-foreground sm:text-2xl">
                {displayName}
              </h2>

              <p className="mt-0.5 truncate text-xs text-muted-foreground">
                <span className="font-semibold text-foreground/80">
                  {gymName}
                </span>
                {userEmail ? ` • ${userEmail}` : ''}
              </p>

              <p className="mt-1.5 text-[11px] text-muted-foreground">
                Toca el ícono de cámara para actualizar tu foto (JPG, PNG o WebP · máx. 2 MB).
              </p>
            </div>
          </div>

          {/* 3 Live Business KPI Bento Tiles */}
          <div className="grid grid-cols-3 gap-2.5 lg:w-[340px] lg:shrink-0">
            <div className="flex min-w-0 flex-col justify-between rounded-2xl border border-border/60 bg-background/70 p-3 text-center">
              <span className="inline-flex items-center justify-center gap-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                <Users className="size-3 text-primary" />
                Activos
              </span>
              <p className="mt-1 text-lg font-black tabular-nums text-primary sm:text-xl">
                {stats.activeClients}
              </p>
            </div>
            <div className="flex min-w-0 flex-col justify-between rounded-2xl border border-border/60 bg-background/70 p-3 text-center">
              <span className="inline-flex items-center justify-center gap-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                <Layers className="size-3 text-primary" />
                Rutinas
              </span>
              <p className="mt-1 text-lg font-black tabular-nums text-foreground sm:text-xl">
                {stats.routines}
              </p>
            </div>
            <div className="flex min-w-0 flex-col justify-between rounded-2xl border border-border/60 bg-background/70 p-3 text-center">
              <span className="inline-flex items-center justify-center gap-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                <Activity className="size-3 text-primary" />
                Ses. 7d
              </span>
              <p className="mt-1 text-lg font-black tabular-nums text-foreground sm:text-xl">
                {stats.weeklySessions}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* ─── 2-COLUMN BALANCED BENTO GRID ─── */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* LEFT: Identity + Live Client Preview */}
        <div className="flex flex-col gap-5 lg:col-span-6">
          <Card className="rounded-3xl border-border/80 shadow-sm">
            <CardHeader>
              <CardTitle>Identidad del Coach</CardTitle>
              <CardDescription>
                Así te verán tus asesorados en mensajes, rutinas y notificaciones.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-5">
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  handleSave()
                }}
                className="flex flex-col gap-5"
              >
                <FieldGroup>
                  <Field>
                    <FieldLabel htmlFor="coach-full-name">
                      Nombre público
                    </FieldLabel>
                    <Input
                      id="coach-full-name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      autoComplete="name"
                      placeholder="Tu nombre y apellido"
                    />
                  </Field>
                </FieldGroup>

                {/* Live Client-Facing Preview */}
                <div className="rounded-2xl border border-border/70 bg-muted/20 p-3.5">
                  <span className="text-[10px] font-black uppercase tracking-[0.16em] text-muted-foreground">
                    Vista previa en chat del alumno
                  </span>
                  <div className="mt-2.5 flex items-center gap-3 rounded-xl border border-border/60 bg-background/90 px-3 py-2.5">
                    <div className="relative size-10 shrink-0 overflow-hidden rounded-full border border-primary/30 bg-muted">
                      {avatarUrl ? (
                        <Image
                          src={avatarUrl}
                          alt={displayName}
                          fill
                          className="object-cover"
                          sizes="40px"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-xs font-black text-muted-foreground">
                          {initials || 'RU'}
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-black tracking-tight text-foreground">
                        {displayName}
                      </p>
                      <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                        <span className="size-1.5 rounded-full bg-emerald-500" />
                        Tu Coach · {gymName}
                      </p>
                    </div>
                    <MessageCircle className="size-4 shrink-0 text-primary/70" />
                  </div>
                </div>

                <div className="border-t border-border/50 pt-4">
                  <Button
                    type="submit"
                    disabled={saving || uploadingAvatar || !hasNameChanges}
                    className="w-full rounded-xl font-bold sm:w-auto"
                  >
                    {saving ? 'Guardando…' : 'Guardar cambios'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <Card className="rounded-3xl border-border/80 shadow-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Lock className="size-4 text-primary" aria-hidden />
                Contraseña de acceso
              </CardTitle>
              <CardDescription>
                Actualiza tu clave de administrador cuando lo necesites.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <FieldGroup>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field>
                    <FieldLabel htmlFor="coach-new-password">
                      Nueva contraseña
                    </FieldLabel>
                    <PasswordInput
                      id="coach-new-password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Mínimo 6 caracteres"
                      autoComplete="new-password"
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="coach-confirm-password">
                      Confirmar
                    </FieldLabel>
                    <PasswordInput
                      id="coach-confirm-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Repite la contraseña"
                      autoComplete="new-password"
                    />
                  </Field>
                </div>
                <div className="pt-1">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={handleChangePassword}
                    disabled={changingPassword || !newPassword}
                    className="w-full rounded-xl font-bold sm:w-auto"
                  >
                    {changingPassword
                      ? 'Actualizando…'
                      : 'Actualizar contraseña'}
                  </Button>
                </div>
              </FieldGroup>
            </CardContent>
          </Card>
        </div>

        {/* RIGHT: Alerts Command Center + PWA Install */}
        <div className="flex flex-col gap-5 lg:col-span-6">
          <Card className="rounded-3xl border-border/80 shadow-sm">
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="flex items-center gap-2">
                  <Bell className="size-4 text-primary" aria-hidden />
                  Centro de Alertas del Coach
                </CardTitle>
                <Badge
                  variant="outline"
                  className={cn(
                    'rounded-full text-[10px] font-bold',
                    pushSubscribed
                      ? 'border-success/35 bg-success/15 text-success'
                      : 'border-border bg-muted/40 text-muted-foreground',
                  )}
                >
                  {pushSubscribed ? 'Activas' : 'Inactivas'}
                </Badge>
              </div>
              <CardDescription>
                Entérate al instante cuando tus asesorados terminen entrenos, rompan PRs, reporten molestias o te escriban.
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
                        Instalar RU Coach
                      </span>
                      <span className="text-xs text-muted-foreground">
                        Pantalla completa y notificaciones nativas en iOS, Android o escritorio.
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

              <div className="flex flex-col gap-3 rounded-2xl border border-border/60 bg-muted/15 p-4">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <Bell
                      className="mt-0.5 size-4 shrink-0 text-primary"
                      aria-hidden
                    />
                    <div className="flex flex-col gap-0.5">
                      <span className="text-sm font-bold">
                        Notificaciones Push en este dispositivo
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {!pushSupported && isIOSDevice && !standalone
                          ? 'En iPhone/iPad, primero instala RU Coach en tu pantalla de inicio para activar alertas.'
                          : 'Alertas en tiempo real de sesiones, récords personales, cambios de ejercicio, dolor y mensajes.'}
                      </span>
                    </div>
                  </div>
                  <Switch
                    checked={pushSubscribed}
                    onCheckedChange={handleTogglePush}
                    disabled={!pushSupported || pushLoading}
                    aria-label="Activar notificaciones Push del Coach"
                  />
                </div>

                {pushSubscribed && (
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/40 pt-3">
                    <span className="text-xs text-muted-foreground">
                      Comprueba que tu dispositivo recibe alertas correctamente.
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={handleTestPush}
                      disabled={testingPush || pushLoading}
                      className="shrink-0 rounded-xl text-xs font-bold"
                    >
                      {testingPush ? (
                        <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                      ) : (
                        <Send className="mr-1.5 size-3.5" />
                      )}
                      Probar notificación
                    </Button>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
