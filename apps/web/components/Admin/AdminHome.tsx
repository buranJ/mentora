'use client'

import Link from 'next/link'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import { Buildings, CaretRight, ShieldStar, Users } from '@phosphor-icons/react'
import { useLHSession } from '@components/Contexts/LHSessionContext'
import { getAPIUrl } from '@services/config/config'
import { apiFetch } from '@services/utils/ts/requests'
import { queryKeys } from '@/lib/query/keys'

type OrganizationSummary = {
  id: number
  name: string
  slug: string
  user_count: number
  course_count: number
}

type PaginatedOrganizations = { items: OrganizationSummary[]; total: number }
type PaginatedUsers = { total: number }

function SummaryCard({ label, value, icon }: { label: string; value: number; icon: ReactNode }) {
  return (
    <div className="mentora-management-card p-5 text-white">
      <div className="flex items-start justify-between gap-4">
        <p className="text-sm text-white/55">{label}</p>
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-violet-400/15 text-violet-200">{icon}</span>
      </div>
      <p className="mt-5 text-3xl font-semibold tabular-nums">{value.toLocaleString()}</p>
    </div>
  )
}

function LoadingState({ label }: { label: string }) {
  return (
    <div aria-busy="true" aria-label={label} className="space-y-6 animate-pulse">
      <div className="h-7 w-64 rounded bg-white/10" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2].map((item) => <div key={item} className="h-32 rounded-2xl bg-white/[0.07]" />)}
      </div>
      <div className="h-64 rounded-2xl bg-white/[0.07]" />
    </div>
  )
}

export default function AdminHome() {
  const { t } = useTranslation()
  const session = useLHSession() as any
  const accessToken = session?.data?.tokens?.access_token
  const user = session?.data?.user
  const organizations = useQuery<PaginatedOrganizations>({
    queryKey: [...queryKeys.superadmin.orgs(), 'admin-home'],
    queryFn: () => apiFetch(`${getAPIUrl()}ee/superadmin/organizations?page=1&limit=5&sort=id`, accessToken),
    enabled: !!accessToken,
    staleTime: 60_000,
  })
  const users = useQuery<PaginatedUsers>({
    queryKey: [...queryKeys.superadmin.users(), 'admin-home'],
    queryFn: () => apiFetch(`${getAPIUrl()}ee/superadmin/users?page=1&limit=1&sort=id`, accessToken),
    enabled: !!accessToken,
    staleTime: 60_000,
  })
  const superadmins = useQuery<PaginatedUsers>({
    queryKey: [...queryKeys.superadmin.users(), 'admin-home', 'superadmins'],
    queryFn: () => apiFetch(`${getAPIUrl()}ee/superadmin/users?page=1&limit=1&sort=id&superadmin=yes`, accessToken),
    enabled: !!accessToken,
    staleTime: 60_000,
  })
  const isLoading = organizations.isLoading || users.isLoading || superadmins.isLoading
  const hasError = organizations.isError || users.isError || superadmins.isError
  const retry = () => {
    void organizations.refetch()
    void users.refetch()
    void superadmins.refetch()
  }

  if (isLoading) return <LoadingState label={t('admin_home.loading')} />
  if (hasError) {
    return (
      <section className="mentora-management-card mx-auto max-w-xl p-8 text-center text-white" role="alert">
        <p className="mentora-eyebrow text-violet-200">Mentora · Superadmin</p>
        <h1 className="mt-2 text-2xl font-semibold">{t('admin_home.error_title')}</h1>
        <p className="mt-2 text-sm text-white/55">{t('admin_home.error_description')}</p>
        <button type="button" onClick={retry} className="mt-6 rounded-lg bg-[var(--mentora-brand)] px-4 py-2 text-sm font-semibold text-white hover:bg-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-200">
          {t('admin_home.retry')}
        </button>
      </section>
    )
  }

  const organizationItems = organizations.data?.items ?? []
  const displayName = user?.first_name || user?.username || t('admin_home.admin')
  return (
    <main className="mentora-admin-page space-y-8">
      <header>
        <p className="mentora-eyebrow text-violet-200">Mentora · Superadmin</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight text-white">{t('admin_home.welcome', { name: displayName })}</h1>
        <p className="mt-2 text-white/55">{t('admin_home.subtitle')}</p>
      </header>
      <section aria-labelledby="admin-summary-title">
        <h2 id="admin-summary-title" className="mb-4 text-lg font-semibold text-white">{t('admin_home.summary_title')}</h2>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <SummaryCard label={t('admin_home.organizations')} value={organizations.data?.total ?? 0} icon={<Buildings size={20} weight="fill" />} />
          <SummaryCard label={t('admin_home.users')} value={users.data?.total ?? 0} icon={<Users size={20} weight="fill" />} />
          <SummaryCard label={t('admin_home.superadmins')} value={superadmins.data?.total ?? 0} icon={<ShieldStar size={20} weight="fill" />} />
        </div>
      </section>
      <section className="mentora-management-card overflow-hidden text-white" aria-labelledby="admin-organizations-title">
        <div className="flex flex-col gap-3 border-b border-white/10 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 id="admin-organizations-title" className="text-lg font-semibold">{t('admin_home.organizations')}</h2>
            <p className="mt-1 text-sm text-white/50">{t('admin_home.organizations_description')}</p>
          </div>
          <Link href="/admin/organizations" className="inline-flex items-center gap-1 self-start rounded text-sm font-semibold text-violet-200 hover:text-white focus:outline-none focus:ring-2 focus:ring-violet-200">
            {t('admin_home.manage_organizations')} <CaretRight size={16} weight="bold" />
          </Link>
        </div>
        {organizationItems.length === 0 ? (
          <div className="p-8 text-center">
            <Buildings size={32} weight="duotone" className="mx-auto text-white/35" />
            <p className="mt-3 font-medium">{t('admin_home.organizations_empty_title')}</p>
            <p className="mt-1 text-sm text-white/50">{t('admin_home.organizations_empty_description')}</p>
          </div>
        ) : (
          <ul className="divide-y divide-white/10">
            {organizationItems.map((organization) => (
              <li key={organization.id}>
                <Link href={`/admin/organizations/${organization.id}`} className="flex flex-col gap-3 p-5 transition-colors hover:bg-white/[0.04] focus:outline-none focus:ring-2 focus:ring-inset focus:ring-violet-200 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{organization.name}</p>
                    <p className="mt-1 text-sm text-white/45">{organization.slug}</p>
                  </div>
                  <div className="flex shrink-0 gap-4 text-sm text-white/60">
                    <span>{t('admin_home.course_count', { count: organization.course_count })}</span>
                    <span>{t('admin_home.member_count', { count: organization.user_count })}</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section aria-labelledby="admin-actions-title">
        <h2 id="admin-actions-title" className="mb-4 text-lg font-semibold text-white">{t('admin_home.quick_actions')}</h2>
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          <Link href="/admin/organizations" className="rounded-lg bg-[var(--mentora-brand)] px-4 py-2.5 text-center text-sm font-semibold text-white hover:bg-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-200">{t('admin_home.manage_organizations')}</Link>
          <Link href="/admin/users" className="rounded-lg border border-white/20 px-4 py-2.5 text-center text-sm font-semibold text-white hover:bg-white/[0.08] focus:outline-none focus:ring-2 focus:ring-violet-200">{t('admin_home.manage_users')}</Link>
        </div>
      </section>
    </main>
  )
}
