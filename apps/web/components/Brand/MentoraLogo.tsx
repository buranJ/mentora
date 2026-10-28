import React from 'react'

type MentoraLogoProps = {
  className?: string
  iconClassName?: string
  wordmarkClassName?: string
  iconOnly?: boolean
}

export default function MentoraLogo({ className = '', iconClassName = '', wordmarkClassName = '', iconOnly = false }: MentoraLogoProps) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`} aria-label="Mentora">
      <img src="/mentora-mark.svg" alt="" aria-hidden="true" className={`h-8 w-10 shrink-0 object-contain ${iconClassName}`} />
      {!iconOnly && <span className={`font-extrabold tracking-[-0.055em] leading-none ${wordmarkClassName}`}>Mentora</span>}
    </span>
  )
}
