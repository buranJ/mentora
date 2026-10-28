import {
  Body,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Preview,
  Section,
  Text,
} from '@react-email/components'
import * as React from 'react'

// Shared transactional email layout (React Email). One flexible template drives
// every message — welcome, purchase, plan change, payment failed, etc. — via an
// accent color plus optional card / transition / bullet blocks. Ported from the
// platform repo's templates/shared.tsx and kept provider-agnostic (rendered to
// HTML by services/emails/resend.ts).

export interface InfoCard {
  label: string
  title: string
  caption?: string
  color: string
}

export interface TransitionCard {
  fromLabel: string
  fromValue: string
  fromColor: string
  toLabel: string
  toValue: string
  toColor: string
}

export interface LearnHouseEmailProps {
  accentColor: string
  heading: string
  subtitle: string
  body?: string
  bulletPoints?: string[]
  card?: InfoCard
  transition?: TransitionCard
  /** Optional call-to-action. */
  cta?: { label: string; href: string }
}

export function LearnHouseEmail({
  accentColor,
  heading,
  subtitle,
  body,
  bulletPoints,
  card,
  transition,
  cta,
}: LearnHouseEmailProps) {
  return (
    <Html>
      <Head />
      <Preview>{subtitle}</Preview>
      <Body style={{ backgroundColor: '#f5f5f5', fontFamily: 'Inter, Helvetica, Arial, sans-serif', margin: 0, padding: '24px 0' }}>
        <Container style={{ backgroundColor: '#ffffff', borderRadius: 16, overflow: 'hidden', maxWidth: 560, margin: '0 auto', border: '1px solid #eee' }}>
          {/* Accent bar */}
          <div style={{ height: 6, backgroundColor: accentColor }} />

          <Section style={{ padding: '32px 40px 8px' }}>
            <div style={{ margin: '0 0 24px' }}>
              <svg width="174" height="35" viewBox="0 0 220 44" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Mentora">
                <g transform="translate(0 1) scale(.30)">
                  <path fill="#172033" d="M1 14C1 5 7 0 16 0c38 0 68 29 68 67v72c-18-23-43-32-69-33-8 0-14-6-14-14V14Z" />
                  <path fill="#6D5DFC" d="M92 67C92 29 122 0 160 0c9 0 15 5 15 14v78c0 8-6 14-14 14-26 1-51 10-69 33V67Z" />
                </g>
                <text x="60" y="33" fill="#172033" fontFamily="Arial,sans-serif" fontSize="31" fontWeight="800" letterSpacing="-1.5">Mentora</text>
              </svg>
            </div>
            <Heading style={{ fontSize: 24, fontWeight: 800, color: '#171717', margin: '0 0 8px', lineHeight: 1.25 }}>
              {heading}
            </Heading>
            <Text style={{ fontSize: 15, color: '#525252', margin: 0, lineHeight: 1.5 }}>{subtitle}</Text>
          </Section>

          {body && (
            <Section style={{ padding: '8px 40px' }}>
              <Text style={{ fontSize: 14, color: '#404040', margin: 0, lineHeight: 1.6 }}>{body}</Text>
            </Section>
          )}

          {card && (
            <Section style={{ padding: '8px 40px' }}>
              <div style={{ border: `1px solid ${card.color}22`, backgroundColor: `${card.color}0d`, borderRadius: 12, padding: '16px 18px' }}>
                <Text style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5, color: card.color, margin: '0 0 4px' }}>
                  {card.label}
                </Text>
                <Text style={{ fontSize: 18, fontWeight: 700, color: '#171717', margin: 0 }}>{card.title}</Text>
                {card.caption && <Text style={{ fontSize: 12, color: '#737373', margin: '2px 0 0' }}>{card.caption}</Text>}
              </div>
            </Section>
          )}

          {transition && (
            <Section style={{ padding: '8px 40px' }}>
              <div style={{ display: 'flex', gap: 12, alignItems: 'stretch' }}>
                <div style={{ flex: 1, border: `1px solid ${transition.fromColor}22`, backgroundColor: `${transition.fromColor}0d`, borderRadius: 12, padding: '12px 14px' }}>
                  <Text style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase', color: transition.fromColor, margin: '0 0 2px' }}>{transition.fromLabel}</Text>
                  <Text style={{ fontSize: 16, fontWeight: 700, color: '#171717', margin: 0 }}>{transition.fromValue}</Text>
                </div>
                <div style={{ flex: 1, border: `1px solid ${transition.toColor}22`, backgroundColor: `${transition.toColor}0d`, borderRadius: 12, padding: '12px 14px' }}>
                  <Text style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase', color: transition.toColor, margin: '0 0 2px' }}>{transition.toLabel}</Text>
                  <Text style={{ fontSize: 16, fontWeight: 700, color: '#171717', margin: 0 }}>{transition.toValue}</Text>
                </div>
              </div>
            </Section>
          )}

          {bulletPoints && bulletPoints.length > 0 && (
            <Section style={{ padding: '8px 40px' }}>
              {bulletPoints.map((point, i) => (
                <Text key={i} style={{ fontSize: 14, color: '#404040', margin: '0 0 6px', lineHeight: 1.5 }}>
                  <span style={{ color: accentColor, fontWeight: 700, marginRight: 8 }}>•</span>
                  {point}
                </Text>
              ))}
            </Section>
          )}

          {cta && (
            <Section style={{ padding: '16px 40px 8px' }}>
              <a
                href={cta.href}
                style={{ display: 'inline-block', backgroundColor: accentColor, color: '#ffffff', fontWeight: 700, fontSize: 14, padding: '11px 22px', borderRadius: 10, textDecoration: 'none' }}
              >
                {cta.label}
              </a>
            </Section>
          )}

          <Hr style={{ borderColor: '#eee', margin: '24px 40px 0' }} />
          <Section style={{ padding: '16px 40px 32px' }}>
            <Text style={{ fontSize: 12, color: '#a3a3a3', margin: 0 }}>
              Mentora — the learning platform.
            </Text>
          </Section>
        </Container>
      </Body>
    </Html>
  )
}

export default LearnHouseEmail
