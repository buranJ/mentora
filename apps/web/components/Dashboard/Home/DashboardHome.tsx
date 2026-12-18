'use client'
import React from 'react'
import Link from 'next/link'
import {
  PlusCircle,
} from '@phosphor-icons/react'
import { useTranslation } from 'react-i18next'
import { useLHSession } from '@components/Contexts/LHSessionContext'
import { useOrg } from '@components/Contexts/OrgContext'
import { usePlan } from '@components/Hooks/usePlan'
import useAdminStatus from '@components/Hooks/useAdminStatus'
import QuickStats from './QuickStats'
import RecentCourses from './RecentCourses'
import RecentMembers from './RecentMembers'
import ContentOverview from './ContentOverview'
import UsageOverview from './UsageOverview'
import LiveAgendaPanel from '@components/LiveLearning/LiveAgendaPanel'
import HomeworkPanel from '@components/Homework/HomeworkPanel'

export default function DashboardHome() {
  const { t } = useTranslation()
  const session = useLHSession() as any
  const org = useOrg() as any
  const username = session?.data?.user?.first_name || session?.data?.user?.username || ''
  const { canManageOrg, rights } = useAdminStatus()
  const canCreateCourse = rights?.courses?.action_create === true
  const canReadMembers = rights?.users?.action_read === true

  const plan = usePlan()
  const showUsage = canManageOrg && plan !== 'oss'

  return (
    <div className="mentora-management-page h-full w-full">
      <div className="mentora-page px-4 sm:px-10 pt-8 pb-10">
        <div className="space-y-5 max-w-[1600px] mx-auto w-full">
          {/* Welcome Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="mentora-display text-3xl text-[var(--mentora-ink)]">
                {t('dashboard.home.welcome_back')}{username ? `, ${username}` : ''}
              </h1>
              {org?.name && <p className="mt-2 text-sm text-[var(--mentora-ink-soft)]">{org.name}</p>}
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {canCreateCourse && (
                <Link
                  href="/dash/courses?new=true"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-gray-900 rounded-lg hover:bg-gray-800 transition-colors"
                >
                  <PlusCircle size={14} weight="bold" />
                  {t('dashboard.home.create_course')}
                </Link>
              )}
            </div>
          </div>

          <div className="space-y-5">
            <ContentOverview showMembers={canReadMembers} />
            {org?.slug && <div className="grid items-start gap-4 xl:grid-cols-2">
              <LiveAgendaPanel orgslug={org.slug} management manageAll={canManageOrg} />
              <HomeworkPanel orgslug={org.slug} management />
            </div>}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className={showUsage ? 'lg:col-span-2 space-y-6' : 'lg:col-span-3 space-y-6'}>
                <RecentCourses />
                {canReadMembers && <RecentMembers />}
              </div>
              {showUsage && (
                <div className="space-y-6">
                  <UsageOverview />
                  <QuickStats />
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
