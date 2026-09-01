import React from 'react'
import type { Metadata } from 'next'
import UserList from '@components/Admin/UserList'
import AdminPageHeader from '@components/Admin/AdminPageHeader'

export const metadata: Metadata = {
  title: 'Users',
}

export default function AdminUsersPage() {
  return (
    <div className="mentora-admin-page">
      <AdminPageHeader section="users" />
      <UserList />
    </div>
  )
}
