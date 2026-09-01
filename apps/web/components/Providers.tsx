'use client'
import React, { useState } from 'react'
import { SessionProvider } from '@components/Contexts/AuthContext'
import LHSessionProvider from '@components/Contexts/LHSessionContext'
import AuthFetchInterceptor from '@components/Contexts/AuthFetchInterceptor'
import PostHogProvider from '@components/Contexts/PostHogProvider'
import I18nProvider from '@components/Contexts/I18nContext'
import DirectionProvider from '@components/Contexts/DirectionProvider'
import { BackgroundTasksProvider } from '@components/Contexts/BackgroundTasksContext'
import BackgroundTasksPanel from '@components/BackgroundTasks/BackgroundTasksPanel'
import { QueryClientProvider } from '@tanstack/react-query'
import { ReactQueryDevtools } from '@tanstack/react-query-devtools'
import { makeQueryClient } from '@/lib/query/client'

export default function Providers({
  children,
  initialLocale,
  initialResource,
}: {
  children: React.ReactNode
  initialLocale: string
  initialResource?: Record<string, unknown>
}) {
  const [queryClient] = useState(() => makeQueryClient())

  return (
    <QueryClientProvider client={queryClient}>
      <SessionProvider refetchInterval={600000}>
        <AuthFetchInterceptor />
        <LHSessionProvider>
          <PostHogProvider>
            <I18nProvider initialLocale={initialLocale} initialResource={initialResource}>
              {/* Inside I18nProvider so it re-renders when the language changes. */}
              <DirectionProvider>
                <BackgroundTasksProvider>
                  {children}
                  <BackgroundTasksPanel />
                </BackgroundTasksProvider>
              </DirectionProvider>
            </I18nProvider>
          </PostHogProvider>
        </LHSessionProvider>
      </SessionProvider>
      {process.env.NODE_ENV === 'development' && <ReactQueryDevtools initialIsOpen={false} />}
    </QueryClientProvider>
  )
}
