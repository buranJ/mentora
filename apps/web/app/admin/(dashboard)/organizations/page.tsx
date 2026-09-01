import React from 'react'
import type { Metadata } from 'next'
import OrganizationList from '@components/Admin/OrganizationList'
import AdminPageHeader from '@components/Admin/AdminPageHeader'

export const metadata: Metadata = {
  title: 'Organizations',
}

export default function AdminOrganizationsPage() {
  return (
    <div className="mentora-admin-page">
      <AdminPageHeader section="organizations" />
      <OrganizationList />
    </div>
  )
}
