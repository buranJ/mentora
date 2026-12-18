'use client'
import React from 'react'
import Link from 'next/link'
import MentoraLogo from '@components/Brand/MentoraLogo'
import { getOrgLogoMediaDirectory, getOrgAuthBackgroundMediaDirectory } from '@services/media/media'
import { getUriWithOrg } from '@services/config/config'
import { cn } from '@/lib/utils'
import { usePlan } from '@components/Hooks/usePlan'

// Default Mentora auth panel: the same warm night gradient as the home hero.
const MENTORA_AUTH_GRADIENT =
  'radial-gradient(60% 70% at 85% 10%, rgb(242 163 107 / .28) 0%, transparent 60%), ' +
  'radial-gradient(50% 60% at 0% 100%, rgb(248 210 154 / .12) 0%, transparent 60%), ' +
  'var(--mentora-night)'

interface AuthBrandingPanelProps {
  org: any
  welcomeText?: string
  // No-org (apex) panel copy — platform-style title + subtitle shown at the top
  // of the illustration. Falls back to the login wording when omitted.
  title?: string
  subtitle?: string
  showIllustrationCopy?: boolean
}

export default function AuthBrandingPanel({ org, welcomeText, title, subtitle, showIllustrationCopy = true }: AuthBrandingPanelProps) {
  const authBranding = org?.config?.config?.customization?.auth_branding || org?.config?.config?.general?.auth_branding || {}
  const {
    welcome_message = '',
    background_type = 'gradient',
    background_image = '',
    text_color = 'light',
    unsplash_photographer_name = '',
    unsplash_photographer_url = '',
    unsplash_photo_url = '',
  } = authBranding
  const UNSPLASH_UTM = '?utm_source=LearnHouse&utm_medium=referral'
  const withUtm = (url: string) => (url ? `${url}${UNSPLASH_UTM}` : '')

  // Check if org has enterprise plan - hide LearnHouse branding for enterprise users
  // In OSS mode, always show branding regardless of plan
  const plan = usePlan()
  const isEnterprise = plan === 'enterprise'

  // No org context (the generic apex login) → use the platform's auth
  // illustration instead of the flat gradient.
  const noOrg = !org

  const getBackgroundStyle = (): React.CSSProperties => {
    if (noOrg) {
      return {
        backgroundImage: 'url(/auth-default.webp)',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }
    }
    if (background_type === 'gradient' || !background_image) {
      return {
        background: MENTORA_AUTH_GRADIENT,
      }
    }
    if (background_type === 'custom' && background_image) {
      return {
        backgroundImage: `url(${getOrgAuthBackgroundMediaDirectory(org?.org_uuid, background_image)})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }
    }
    if (background_type === 'unsplash' && background_image) {
      return {
        backgroundImage: `url(${background_image})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }
    }
    return {
      background: MENTORA_AUTH_GRADIENT,
    }
  }

  const displayMessage = welcome_message || welcomeText || ''
  // No-org platform copy (defaults mirror the platform login illustration).
  const noOrgTitle = title || 'С возвращением в Mentora.'
  const noOrgSubtitle =
    subtitle || 'Продолжайте с того места, где остановились — курсы и инструменты уже ждут вас.'
  // Treat the no-org illustration like a photo background: dark scrim, no
  // blueprint-grid overlay.
  const hasCustomBackground = noOrg || (background_type !== 'gradient' && background_image)

  return (
    <div className="relative h-full w-full">
      {/* Inset rounded card (platform-style) */}
      <div className="absolute inset-8 xl:inset-12 rounded-[var(--mentora-radius-xl)] overflow-hidden">
        {/* Base layer: org's chosen background (gradient | custom | unsplash) */}
        <div className="absolute inset-0" style={getBackgroundStyle()} />

        {/* Dark scrim for org photo backgrounds (centered text needs it).
            The no-org illustration stays vivid — it's darkened only at the top. */}
        {hasCustomBackground && !noOrg && (
          <div className="absolute inset-0 bg-black/30" />
        )}

        {/* No-org: top blur + darken so the platform-style heading reads over
            the illustration (mirrors the platform login panel). */}
        {noOrg && (
          <>
            <div
              className="absolute top-0 start-0 end-0 h-[38%] z-[5] backdrop-blur-sm"
              style={{
                maskImage: 'linear-gradient(to bottom, black 10%, transparent 100%)',
                WebkitMaskImage: 'linear-gradient(to bottom, black 10%, transparent 100%)',
              }}
            />
            <div
              className="absolute top-0 start-0 end-0 h-[38%] z-[5] bg-black/35"
              style={{
                maskImage: 'linear-gradient(to bottom, black 10%, transparent 100%)',
                WebkitMaskImage: 'linear-gradient(to bottom, black 10%, transparent 100%)',
              }}
            />
          </>
        )}

        {/* Content */}
        <div className="relative z-10 flex flex-col h-full p-10">
          {/* Product mark; hidden for enterprise users and the no-org apex panel. */}
          {!isEnterprise && !noOrg && (
            <div className="login-topbar">
              <Link prefetch href="/">
                <img
                  src="/mentora-mark.svg"
                  alt="Mentora"
                  width={30}
                  height={30}
                  className={cn(
                    "transition-opacity hover:opacity-100",
                    text_color === 'light' ? "bg-white rounded-md p-1" : ""
                  )}
                />
              </Link>
            </div>
          )}

          {noOrg && showIllustrationCopy ? (
            /* No-org apex panel with the product mark and a short heading. */
            <div className="max-w-md text-white">
              <MentoraLogo className="mb-6" iconClassName="rounded bg-white p-1" wordmarkClassName="text-xl" />
              <h1 className="mentora-display text-[32px]">
                {noOrgTitle}
              </h1>
              <p className="mt-3 text-white/55 text-base font-medium leading-relaxed">
                {noOrgSubtitle}
              </p>
            </div>
          ) : noOrg ? (
            <MentoraLogo className="mt-auto text-white" iconClassName="rounded bg-white p-1" wordmarkClassName="text-xl" />
          ) : (
            /* Org panel — centered logo + name (unchanged). */
            <>
              <div className="flex-1 flex items-center justify-center">
                <div className={cn(
                  "flex flex-col items-center text-center gap-6",
                  text_color === 'light' ? "text-white" : "text-gray-900"
                )}>
                  {/* Organization logo */}
                  <Link prefetch href={getUriWithOrg(org?.slug, '/')}>
                    <div className="w-24 h-24 rounded-[1.75rem] ring-1 ring-inset ring-white/10 bg-white flex items-center justify-center overflow-hidden">
                      {org?.logo_image ? (
                        <img
                          src={getOrgLogoMediaDirectory(org.org_uuid, org.logo_image)}
                          alt={org.name}
                          className="w-full h-full object-contain p-3"
                        />
                      ) : (
                        <img src="/mentora-mark.svg" alt="Mentora" className="h-16 w-20 object-contain" />
                      )}
                    </div>
                  </Link>

                  {/* Text content */}
                  <div className="space-y-1">
                    <h1 className="mentora-display text-4xl">{org?.name || 'Mentora'}</h1>
                    {displayMessage && (
                      <p className={cn(
                        "text-lg max-w-sm leading-relaxed",
                        text_color === 'light' ? "text-white/70" : "text-gray-600"
                      )}>
                        {displayMessage}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Bottom spacer for visual balance */}
              <div className="h-10" />
            </>
          )}

          {/* Unsplash attribution (required by Unsplash API guidelines) */}
          {background_type === 'unsplash' && background_image && unsplash_photographer_name && (
            <div className={cn(
              "absolute bottom-3 start-4 end-4 z-10 text-[11px] leading-tight",
              text_color === 'light' ? "text-white/70" : "text-gray-700"
            )}>
              Photo by{' '}
              <a
                href={withUtm(unsplash_photographer_url) || withUtm(unsplash_photo_url)}
                target="_blank"
                rel="noopener noreferrer"
                className="underline hover:opacity-100 opacity-90"
              >
                {unsplash_photographer_name}
              </a>
              {' '}on{' '}
              <a
                href={`https://unsplash.com/${UNSPLASH_UTM}`}
                target="_blank"
                rel="noopener noreferrer"
                className="underline hover:opacity-100 opacity-90"
              >
                Unsplash
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
