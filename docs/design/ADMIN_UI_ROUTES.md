# Admin UI routes

Mentora Community/OSS is a single-organization product. Its administrator is the existing LearnHouse organization `Admin`, and normal administration lives under `/dash`.

| Route | Purpose | Role | Redesigned | Important states |
| --- | --- | --- | --- | --- |
| `/dash` | Organization administration overview | Organization admin | YES | Content loading, empty courses/members, feature availability |
| `/dash/courses` | Organization course management | Organization admin | YES | Search, selection, import/create dialogs, limits |
| `/dash/users/settings/users` | Member, role and access management | Organization manager | YES | Loading, search/filter, empty, export, destructive confirmation |
| `/dash/org/settings/*` | Organization configuration | Organization admin | YES | Validation, save, restricted and destructive sections |
The upstream `/admin` tree is a platform Superadmin/Enterprise surface. It remains license-gated and is intentionally outside the Mentora OSS product flow. Mentora navigation never routes an organization administrator there and does not call `ee/superadmin/*` APIs.
