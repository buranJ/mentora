# Russian translation coverage exclusions

`en.json` is the canonical resource. The coverage test in
`apps/web/tests/ru-translation-coverage.test.mjs` rejects every missing key
outside the explicitly scoped groups below.

The current development organization does not expose these flows in its normal
Community learning experience. They are intentionally excluded from the Phase
3.1 Russian-first gate rather than filled with unused translations solely for
JSON parity:

- `billing.*` and the related usage counters — plan, invoice and add-on UI.
- `mfa.policy.*`, `user.settings.security.mfa.*`, and organization MFA policy
  screens — conditional security flows that require MFA policy setup.
- `dashboard.users.analytics.*`, active-plan overage counters, detailed
  per-student analytics, active-user export/pagination and signup-field
  administration — advanced admin data workflows without development data
  enabled.
- Course-structure bulk actions, sender/SEO configuration and sign-in policy
  administration — conditional organization configuration screens outside the
  default learning flow.
- `editor.blocks.h5p*`, advanced quiz editor controls and H5P embed states —
  optional authoring blocks not enabled in the Mentora demo courses.

If any excluded capability is enabled for the Community demo, its matching
prefix must be removed from the test and translated before it is shown to
learners, instructors or administrators.
