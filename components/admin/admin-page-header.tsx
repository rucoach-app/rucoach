import Image from 'next/image'
import Link from 'next/link'
import { ChevronLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export const ADMIN_DATA_PAGE_SHELL = 'w-full min-w-0 px-4 sm:px-6 md:px-8 pt-4 pb-6 sm:py-8'
export const ADMIN_FORM_PAGE_SHELL = 'w-full min-w-0 max-w-2xl mx-auto px-4 sm:px-6 md:px-8 pt-4 pb-6 sm:py-8'

type AdminPageHeaderProps = {
  kicker?: React.ReactNode
  title: string
  description?: string | React.ReactNode
  backHref?: string
  backLabel?: string
  actions?: React.ReactNode
  sticky?: boolean
  className?: string
}

export function AdminPageHeader({
  kicker,
  title,
  description,
  backHref,
  backLabel = 'Volver',
  actions,
  sticky = true,
  className,
}: AdminPageHeaderProps) {
  return (
    <header
      className={cn(
        'border-b border-border/60 bg-card/85 backdrop-blur-md safe-area-x flex items-center',
        sticky && 'sticky top-0 z-50',
        className,
      )}
    >
      {/* Alineación exacta con el SidebarHeader (min-h-[58px] sm:min-h-[82px]); en iPad 768px apila actions si hay varias para nunca aplastar el título */}
      <div className="w-full flex min-h-[58px] flex-col justify-center gap-2 py-2 sm:min-h-[82px] lg:flex-row lg:items-center lg:justify-between lg:gap-4 lg:py-0 px-4 sm:px-6 md:px-8">
        <div className="flex min-w-0 flex-1 items-center gap-3 md:gap-4 h-full">
          {/* Leading icon: back arrow or logo */}
          <div className="shrink-0 flex items-center h-full">
            {backHref ? (
              <Button
                variant="ghost"
                size="icon"
                asChild
                className="-ml-2.5 size-10 rounded-xl hover:bg-primary/10 hover:text-primary transition-all duration-200 md:ml-0"
              >
                <Link href={backHref} aria-label={backLabel}>
                  <ChevronLeft className="size-6" strokeWidth={2.5} />
                </Link>
              </Button>
            ) : (
              <div className="flex items-center md:hidden">
                <div className="size-9 rounded-xl overflow-hidden border border-primary/35 shadow-xs shrink-0 bg-black flex items-center justify-center">
                  <Image
                    src="/android-chrome-192x192.png"
                    alt="Logo RU Coach"
                    width={36}
                    height={36}
                    className="size-full object-contain"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Title block */}
          <div className="min-w-0 flex flex-col justify-center sm:h-full">
            {kicker ? (
              <div className="mb-0.5 text-[10px] font-black uppercase tracking-[0.18em] text-primary leading-none">
                {kicker}
              </div>
            ) : null}
            <h1 className="truncate text-lg font-black tracking-tight sm:text-2xl text-foreground leading-[1.15]">
              {title}
            </h1>
            {description ? (
              typeof description === 'string' ? (
                <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground font-medium">
                  {description}
                </p>
              ) : (
                <div className="mt-0.5 text-xs text-muted-foreground font-medium">{description}</div>
              )
            ) : null}
          </div>
        </div>

        {/* Actions section */}
        {actions ? (
          <div className="flex w-full flex-wrap items-center gap-2 lg:w-auto lg:flex-nowrap lg:justify-end shrink-0">
            {actions}
          </div>
        ) : null}
      </div>
    </header>
  )
}
