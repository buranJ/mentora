# Mentora design system

## Intent

Mentora is a calm, premium learning environment: editorial enough for long-form study, but practical enough to keep the next action obvious. The system is designed around the authenticated learner experience and remains compatible with organization branding and RTL.

## Tokens

The implementation uses the `--mentora-*` CSS custom properties in `apps/web/styles/globals.css`.

| Area | Token family | Use |
| --- | --- | --- |
| Canvas and surfaces | `--mentora-canvas`, `--mentora-surface`, `--mentora-surface-muted` | Page background, cards, quiet secondary areas |
| Text | `--mentora-ink`, `--mentora-ink-soft` | High-contrast reading and supporting metadata |
| Brand and status | `--mentora-brand`, `--mentora-brand-strong`, `--mentora-success`, `--mentora-warning`, `--mentora-danger` | Primary actions (near-black), progress and semantic feedback |
| Accent | `--mentora-accent`, `--mentora-accent-strong`, `--mentora-accent-soft`, `--mentora-accent-gradient`, `--mentora-focus` | Warm highlight for icons, eyebrow pills, hover on arrow buttons and focus rings |
| Night surfaces | `--mentora-night`, `--mentora-night-surface`, `--mentora-night-line`, `--mentora-night-ink`, `--mentora-night-ink-soft` | Dark editorial bands: home hero and "how it works" |
| Geometry | `--mentora-radius-sm…xl`, `--mentora-shadow-*` | Large, soft radii; consistent hierarchy without excessive borders |

The palette is warm: a beige canvas (`#f4f1ec`), white cards, near-black ink and primary actions, and a peach accent used sparingly.

Organization primary colors remain supported by the navigation shell. Mentora tokens provide the neutral, accessible default when no organization color is configured.

## Type, spacing and layout

- Body text uses Wix Madefor Text (Latin and Cyrillic). Marketing-scale headings use the display face Unbounded through `mentora-display` (`--font-display`); in RTL it falls back to Tajawal.
- Use `mentora-eyebrow` or `mentora-pill` for compact section context and `mentora-title` for route-level titles.
- `mentora-page` provides a responsive content frame with a 1440px maximum width.
- Use 8px-based rhythm in new interfaces; standard card padding is 16–20px and page padding is responsive.
- Use `mentora-surface` for meaningful containers. Avoid nested cards unless a second interaction level is genuinely needed.

## Shared primitives

- `mentora-course-card`: course preview with an inset 16:10 cover, display-face title, author and date pills, and a round arrow CTA; the whole card is one link.
- `GeneratedCourseCover` (`mentora-generated-cover`): cover art for courses without an uploaded thumbnail — a gradient picked deterministically from the course id, soft shapes and the course title in the display face. Used on course cards, the course page and the home hero.
- `mentora-hero` and `mentora-feature-card`: dark editorial bands on the public home page (guests only).
- `mentora-btn` (`--primary`, `--light`, `--accent`, `--ghost-night`): pill buttons. `mentora-arrow-btn`: round arrow action.
- `mentora-pill` (`--night`, `--accent`): tags and facts.
- Primary navigation: pill links with an active state (`aria-current="page"`); labels never wrap.
- Section titles (`TypeOfContentTitle`): round icon badge and a display-face heading.
- Upstream markup patterns restyled centrally in `globals.css` (no per-file edits, so upstream merges stay clean): the dashed "nothing here yet" empty state, the grey settings section header (h1 + h2), and black `rounded-*` buttons/links (rendered as pills).
- The learner shell sits on `--mentora-canvas` and ends with a footer (© year, organization name, optional footer text).
- `mentora-surface`: elevated content, sidebar and live-session containers.
- `mentora-live-shell`: focused, dark presentation shell around the existing LiveKit UI.
- `mentora-management-page` and `mentora-management-card`: operational pages, lists and editor surfaces that retain the learner app's canvas, type scale and focus rules.
- Focus outlines are shared through `.mentora-student` and work for keyboard navigation.

## States and accessibility

Loading keeps the existing skeleton structure so layout does not jump. Empty, error and locked states remain explicit and actionable. Color never carries state alone: text, icons and status labels stay present. Reduced-motion users do not receive card hover animation.

## Responsive and international use

The course grid is auto-fill rather than hard-coded by breakpoint, keeps useful card widths from phone to desktop, and removes hover lift on touch-sized layouts. The system uses logical CSS where possible and preserves the existing Arabic font, direction, line-height and directional-icon rules. New learner copy must be added to English, Russian and Arabic locale files together.

## Role-aware shells

The product has one visual system, not one color per role. Learner, instructor and organization administrator pages share typography, cards, controls, dialog behavior and responsive rules. Role context is communicated by available navigation and actions. Platform Superadmin is not part of the Mentora OSS product.
