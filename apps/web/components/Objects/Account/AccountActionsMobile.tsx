'use client'
import React from 'react'
import Link from 'next/link'
import { User, Lock, ShoppingBag, Settings } from 'lucide-react'
import { getUriWithOrg } from '@services/config/config'
import { useTranslation } from 'react-i18next'

interface AccountActionsMobileProps {
  orgslug: string
  currentSubpage: string
}

const NAV_ITEMS = [
  { id: 'general', icon: Settings, labelKey: 'account.general' },
  { id: 'profile', icon: User, labelKey: 'account.profile' },
  { id: 'security', icon: Lock, labelKey: 'account.security' },
  { id: 'purchases', icon: ShoppingBag, labelKey: 'account.purchases' },
]

export function AccountActionsMobile({ orgslug, currentSubpage }: AccountActionsMobileProps) {
  const { t } = useTranslation()

  return (
    <nav aria-label="Account mobile actions" className="fixed bottom-0 start-0 end-0 z-50 md:hidden">
      <div className="mx-3 mb-4 bg-white/95 backdrop-blur-sm rounded-2xl border border-[var(--mentora-line)] shadow-[var(--mentora-shadow-md)] p-1.5">
        <div className="flex items-center gap-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon
            const isActive = currentSubpage === item.id
            return (
              <Link
                key={item.id}
                href={getUriWithOrg(orgslug, `/account/${item.id}`)}
                className={`flex min-w-0 flex-1 flex-col items-center gap-1 px-1 py-2 rounded-xl transition-colors ${
                  isActive
                    ? 'bg-[var(--mentora-ink)] text-white'
                    : 'text-gray-600 hover:bg-gray-100'
                }`}
              >
                <Icon size={18} />
                <span className="w-full truncate text-center text-[10px] font-medium">
                  {t(item.labelKey)}
                </span>
              </Link>
            )
          })}
        </div>
      </div>
    </nav>
  )
}

export default AccountActionsMobile
