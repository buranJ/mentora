import React from 'react'

/**
 * Cover art for a course that has no uploaded thumbnail. The palette is picked
 * deterministically from the course id, so a course keeps the same colours on
 * every screen and in every session.
 */
const PALETTES = [
  ['#1b1b1f', '#f2a36b', '#f8d29a'], // ember
  ['#10201c', '#3fb58f', '#b9f0d6'], // mint
  ['#141a2e', '#6d7cff', '#c3cbff'], // indigo
  ['#2a1420', '#e46a8f', '#ffc7d6'], // rose
  ['#1d1a10', '#e2b33c', '#f7e3a1'], // amber
  ['#0f1d26', '#3aa6d0', '#b6e6f7'], // ocean
] as const

export function coverPaletteIndex(seed: string): number {
  let hash = 0
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0
  }
  return hash % PALETTES.length
}

interface GeneratedCourseCoverProps {
  seed: string
  title: string
  size?: 'card' | 'hero' | 'mini'
  className?: string
}

export default function GeneratedCourseCover({ seed, title, size = 'card', className = '' }: GeneratedCourseCoverProps) {
  const [base, accent, light] = PALETTES[coverPaletteIndex(seed)]
  const style = {
    '--cover-base': base,
    '--cover-accent': accent,
    '--cover-light': light,
  } as React.CSSProperties

  return (
    <div className={`mentora-generated-cover mentora-generated-cover--${size} ${className}`} style={style}>
      <span className="mentora-generated-cover__shape mentora-generated-cover__shape--a" />
      <span className="mentora-generated-cover__shape mentora-generated-cover__shape--b" />
      <span className="mentora-generated-cover__title" dir="auto">{title}</span>
    </div>
  )
}
