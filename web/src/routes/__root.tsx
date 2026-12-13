import { QueryClientProvider, useQueryErrorResetBoundary } from '@tanstack/react-query'
import {
  createRootRouteWithContext,
  type ErrorComponentProps,
  HeadContent,
  Outlet,
  Scripts,
  useRouter,
} from '@tanstack/react-router'
import { domAnimation, LazyMotion, MotionConfig } from 'motion/react'
import type { ReactNode } from 'react'
import { ErrorBanner } from '@/components/ErrorBanner'
import { THEME_BOOTSTRAP_SCRIPT } from '@/components/ThemeToggle'
import { Button } from '@/components/ui/button'
import { normalizeGatewayError } from '@/lib/gateway/errors'
import type { RouterContext } from '../router'
import stylesUrl from '../styles.css?url'

export const Route = createRootRouteWithContext<RouterContext>()({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      {
        title: 'CertiProof — Verifikasi Sertifikat Digital Terdesentralisasi',
      },
    ],
    links: [
      { rel: 'icon', type: 'image/png', href: '/images/certiproof-logo.png' },
      { rel: 'stylesheet', href: stylesUrl },
    ],
  }),
  shellComponent: RootDocument,
  component: RootComponent,
  errorComponent: RootErrorFallback,
  notFoundComponent: RootNotFoundFallback,
})

function RootComponent() {
  return <Outlet />
}

function RootDocument({ children }: Readonly<{ children: ReactNode }>) {
  const { queryClient } = Route.useRouteContext()

  return (
    <html lang="id" className="dark" suppressHydrationWarning>
      <head>
        <HeadContent />
        <script
          // biome-ignore lint/security/noDangerouslySetInnerHtml: Inline pre-paint theme hydration prevents dark-to-light FOUC without server storage.
          dangerouslySetInnerHTML={{ __html: THEME_BOOTSTRAP_SCRIPT }}
        />
      </head>
      <body className="min-h-screen bg-canvas text-ink antialiased">
        <QueryClientProvider client={queryClient}>
          <LazyMotion features={domAnimation}>
            <MotionConfig reducedMotion="user">{children}</MotionConfig>
          </LazyMotion>
        </QueryClientProvider>
        <Scripts />
      </body>
    </html>
  )
}

export function RootErrorFallback({ error, reset }: ErrorComponentProps) {
  const queryErrorReset = useQueryErrorResetBoundary()
  const router = useRouter()
  const normalized = normalizeGatewayError(error)

  const handleRetry = () => {
    queryErrorReset.reset()
    reset()
    void router.invalidate()
  }

  return (
    <main className="mx-auto flex min-h-[60vh] max-w-[1200px] flex-col justify-center gap-4 px-4 py-12 sm:px-6">
      <ErrorBanner
        title="Terjadi Gangguan Saat Memuat Halaman"
        message={normalized.message}
        code={normalized.code}
        onRetry={handleRetry}
      />
      <div>
        <Button asChild variant="secondary">
          <a href="/">Kembali ke Beranda Verifikasi</a>
        </Button>
      </div>
    </main>
  )
}

function RootNotFoundFallback() {
  return (
    <main className="mx-auto flex min-h-[60vh] max-w-[1200px] flex-col justify-center gap-4 px-4 py-12 sm:px-6">
      <div className="rounded-lg border border-border bg-surface p-8">
        <p className="text-xs font-medium tracking-[0.08em] text-muted-ink uppercase">404</p>
        <h1 className="mt-2 font-display text-[36px] leading-[1.15] font-normal tracking-[-0.015em] text-ink">
          Halaman Tidak Ditemukan
        </h1>
        <p className="mt-2 max-w-[54ch] text-base text-body">
          Rute yang Anda tuju tidak tersedia. Gunakan portal verifikasi publik untuk memeriksa
          sertifikat.
        </p>
        <div className="mt-6">
          <Button asChild variant="default">
            <a href="/">Buka Verifikasi Publik</a>
          </Button>
        </div>
      </div>
    </main>
  )
}
