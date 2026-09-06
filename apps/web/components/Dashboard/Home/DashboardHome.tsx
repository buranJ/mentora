'use client'
import React from 'react'
import Link from 'next/link'
import {
  PlusCircle,
  GearSix,
  Users,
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

const PLAN_COLORS: Record<string, { bg: string; text: string }> = {
  free: { bg: 'bg-gray-100', text: 'text-gray-600' },
  oss: { bg: 'bg-emerald-100', text: 'text-emerald-700' },
  standard: { bg: 'bg-blue-100', text: 'text-blue-700' },
  pro: { bg: 'bg-purple-100', text: 'text-purple-700' },
  enterprise: { bg: 'bg-amber-100', text: 'text-amber-700' },
}

export default function DashboardHome() {
  const { t } = useTranslation()
  const session = useLHSession() as any
  const org = useOrg() as any
  const username = session?.data?.user?.username || ''
  const { canManageOrg, rights } = useAdminStatus()
  const canCreateCourse = rights?.courses?.action_create === true
  const canReadMembers = rights?.users?.action_read === true

  const plan = usePlan()
  const planStyle = PLAN_COLORS[plan] || PLAN_COLORS.free

  return (
    <div className="mentora-management-page h-full w-full">
      <div className="mentora-page px-4 sm:px-10 pt-8 pb-10">
        <div className="space-y-6 max-w-[1600px] mx-auto w-full">
          {/* Welcome Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="mentora-eyebrow">
                {canManageOrg
                  ? t('dashboard.home.school_admin_eyebrow')
                  : t('dashboard.home.instructor_eyebrow')}
              </p>
              <h1 className="mt-1 text-2xl font-bold text-gray-900">
                {t('dashboard.home.welcome_back')}{username ? `, ${username}` : ''}
              </h1>
              <p className="mt-1 max-w-2xl text-sm text-gray-500">
                {canManageOrg
                  ? t('dashboard.home.school_admin_description')
                  : t('dashboard.home.instructor_description')}
              </p>
              <div className="flex items-center gap-2 mt-1.5">
                <span
                  className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full capitalize ${planStyle.bg} ${planStyle.text}`}
                >
                  {plan === 'oss' ? 'OSS' : `${plan} ${t('dashboard.home.plan')}`}
                </span>
                {org?.name && (
                  <span className="text-xs text-gray-400">{org.name}</span>
                )}
              </div>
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
              {canReadMembers && (
                <Link
                  href="/dash/users/settings/users"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-gray-600 bg-white rounded-lg nice-shadow hover:bg-gray-50 transition-colors"
                >
                  <Users size={14} weight="bold" />
                  {t('dashboard.home.members')}
                </Link>
              )}
              {canManageOrg && (
                <Link
                  href="/dash/org/settings/general"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-gray-600 bg-white rounded-lg nice-shadow hover:bg-gray-50 transition-colors"
                >
                  <GearSix size={14} weight="bold" />
                  {t('dashboard.home.settings')}
                </Link>
              )}
            </div>
          </div>

          <div className="space-y-6">
            <ContentOverview showMembers={canReadMembers} />
            {org?.slug && <LiveAgendaPanel orgslug={org.slug} management manageAll={canManageOrg} />}
            {org?.slug && <HomeworkPanel orgslug={org.slug} management />}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className={canManageOrg ? 'lg:col-span-2 space-y-6' : 'lg:col-span-3 space-y-6'}>
                <RecentCourses />
                {canReadMembers && <RecentMembers />}
              </div>
              {canManageOrg && (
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
