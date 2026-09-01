import { getOrganizationContextInfo } from '@services/organizations/orgs'
import { getAuthOrgSlug } from '@services/org/orgResolution'
import ForgotPasswordClient from './forgot'
import { Metadata } from 'next'
import { resolveInitialLocale } from '@/lib/locale.server'
import OrgNotFound from '@components/Objects/StyledElements/Error/OrgNotFound'

export async function generateMetadata(): Promise<Metadata> {
  const locale = await resolveInitialLocale()
  const title = locale === 'ru' ? 'Восстановление пароля' : 'Password recovery'
  const orgslug = await getAuthOrgSlug()

  if (!orgslug) {
    return { title: `${title} — Mentora` }
  }

  let org: any = null
  try {
    org = await getOrganizationContextInfo(orgslug, {
      revalidate: 60,
      tags: ['organizations'],
    })
  } catch {
    // Stale cookie or unknown org — fall back to generic title
  }

  return {
    title: title + ` — ${org?.name || 'Mentora'}`,
    robots: { index: false, follow: false },
  }
}

const ForgotPasswordPage = async () => {
  const orgslug = await getAuthOrgSlug()

  let org: any = null
  if (orgslug) {
    try {
      org = await getOrganizationContextInfo(orgslug, {
        revalidate: 60,
        tags: ['organizations'],
      })
    } catch {
      org = null
    }
    if (!org) {
      return <OrgNotFound />
    }
  }
  // Org-less apex: `org` stays null (unbranded). Password reset is platform-level
  // (by email), so no org is needed for the reset call.

  return <ForgotPasswordClient org={org} />
}

export default ForgotPasswordPage
