'use client'
import AdminTopMenu from '@components/Admin/AdminLeftMenu'
import SuperadminAuthorization from '@components/Security/SuperadminAuthorization'
import React from 'react'

export default function AdminDashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <SuperadminAuthorization>
      <div className="mentora-admin-shell">
        <AdminTopMenu />
        <div>{children}</div>
      </div>
    </SuperadminAuthorization>
  )
}
