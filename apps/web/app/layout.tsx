import '../styles/globals.css'
import '@livekit/components-styles'
import React from 'react'
import type { Metadata } from 'next'
import Providers from '@components/Providers'
import { Wix_Madefor_Text, Tajawal, Unbounded } from 'next/font/google'
import { directionForLanguage } from '@/lib/direction'
import { loadInitialLocaleResource, resolveInitialLocale } from '@/lib/locale.server'

// The cyrillic subset is required: without it every Russian string fell back
// to the operating system's font instead of the product typeface.
const wixMadeforText = Wix_Madefor_Text({
  subsets: ['latin', 'cyrillic'],
  display: 'swap',
  variable: '--font-default',
})

// Wix Madefor Text has no Arabic subset, so Arabic would otherwise fall back to
// whatever the OS provides — Geeza Pro, Segoe UI, Noto — and look like a
// different product on every platform.
//
// Tajawal is the Arabic face for the whole product. It is FORCED whenever the
// UI is Arabic (see globals.css), not merely offered as a fallback: Tajawal
// ships a Latin subset too, so a mixed Arabic screen renders in one typeface
// instead of switching per glyph between two designs with different
// proportions.
//
// Weights are 200-900 with no 600 — a `font-semibold` element rounds up to 700,
// which is the intended reading.
const tajawal = Tajawal({
  subsets: ['arabic', 'latin'],
  weight: ['300', '400', '500', '700', '800'],
  display: 'swap',
  variable: '--font-arabic',
})

// Display face for marketing-scale headings (hero, section titles, course
// cards). Used through the --font-display variable only; body copy stays on
// Wix Madefor Text.
const unbounded = Unbounded({
  subsets: ['latin', 'cyrillic'],
  // Every display style in globals.css uses weight 600; loading more faces
  // only adds font requests.
  weight: ['600'],
  display: 'swap',
  variable: '--font-display',
})

export const metadata: Metadata = {
  icons: { icon: '/mentora-mark.svg', shortcut: '/favicon.ico', apple: '/mentora-apple-icon.png' },
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const initialLocale = await resolveInitialLocale()
  const initialResource = await loadInitialLocaleResource(initialLocale)

  return (
    <html
      className={`${wixMadeforText.variable} ${tajawal.variable} ${unbounded.variable}`}
      lang={initialLocale}
      dir={directionForLanguage(initialLocale)}
    >
      <head>
        {/* Synchronous script — blocks parsing to guarantee window.__RUNTIME_CONFIG__ exists before any JS runs.
            Next.js <Script strategy="beforeInteractive"> is not truly blocking in all browsers (Safari). */}
        {/* eslint-disable-next-line @next/next/no-sync-scripts */}
        <script src="/runtime-config.js" />
        {/* Prevent white flash on embed routes: set html+body bg before body is painted.
            Reads the optional ?bgcolor param (hex-validated) or defaults to dark. */}
        {/* eslint-disable-next-line @next/next/no-sync-scripts */}
        <script src="/embed-bg.js" />
      </head>
      <body>
        <Providers initialLocale={initialLocale} initialResource={initialResource}>
          <main className="animate-fade-in">
            {children}
          </main>
        </Providers>
      </body>
    </html>
  )
}
