# Mentora design system

## Intent

Mentora is a calm, premium learning environment: editorial enough for long-form study, but practical enough to keep the next action obvious. The system is designed around the authenticated learner experience and remains compatible with organization branding and RTL.

## Tokens

The implementation uses the `--mentora-*` CSS custom properties in `apps/web/styles/globals.css`.

| Area | Token family | Use |
| --- | --- | --- |
| Canvas and surfaces | `--mentora-canvas`, `--mentora-surface`, `--mentora-surface-muted` | Page background, cards, quiet secondary areas |
| Text | `--mentora-ink`, `--mentora-ink-soft` | High-contrast reading and supporting metadata |
| Brand and status | `--mentora-brand`, `--mentora-brand-strong`, `--mentora-success`, `--mentora-warning`, `--mentora-danger` | Primary actions, progress and semantic feedback |
| Geometry | `--mentora-radius-*`, `--mentora-shadow-*` | Consistent hierarchy without excessive borders |

Organization primary colors remain supported by the navigation shell. Mentora tokens provide the neutral, accessible default when no organization color is configured.

## Type, spacing and layout

- Use `mentora-eyebrow` for compact section context and `mentora-title` for route-level titles.
- `mentora-page` provides a responsive content frame with a 1440px maximum width.
- Use 8px-based rhythm in new interfaces; standard card padding is 16–20px and page padding is responsive.
- Use `mentora-surface` for meaningful containers. Avoid nested cards unless a second interaction level is genuinely needed.

## Shared primitives

- `mentora-course-card`: course preview with a 16:9 visual cover, readable metadata and an explicit learner CTA.
- `mentora-surface`: elevated content, sidebar and live-session containers.
- `mentora-live-shell`: focused, dark presentation shell around the existing LiveKit UI.
- `mentora-management-page` and `mentora-management-card`: operational pages, lists and editor surfaces that retain the learner app's canvas, type scale and focus rules.
- `mentora-admin-shell` and `mentora-admin-page`: cross-organization operations with the same Mentora palette and geometry on a darker operational canvas.
- Focus outlines are shared through `.mentora-student` and work for keyboard navigation.

## States and accessibility

Loading keeps the existing skeleton structure so layout does not jump. Empty, error and locked states remain explicit and actionable. Color never carries state alone: text, icons and status labels stay present. Reduced-motion users do not receive card hover animation.

## Responsive and international use

The course grid is auto-fill rather than hard-coded by breakpoint, keeps useful card widths from phone to desktop, and removes hover lift on touch-sized layouts. The system uses logical CSS where possible and preserves the existing Arabic font, direction, line-height and directional-icon rules. New learner copy must be added to English, Russian and Arabic locale files together.

## Role-aware shells

The product has one visual system, not one color per role. Learner, instructor and organization administrator pages share typography, cards, controls, dialog behavior and responsive rules. Role context is communicated by available navigation and actions. Superadmin is a distinct security scope, not a second product.
