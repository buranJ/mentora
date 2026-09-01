# Admin UI routes

Organization administration lives under `/dash`; cross-organization operations live under `/admin` and remain protected by `SuperadminAuthorization`.

| Route | Purpose | Role | Redesigned | Important states |
| --- | --- | --- | --- | --- |
| `/dash` | Organization administration overview | Organization admin | YES | Content loading, empty courses/members, feature availability |
| `/dash/courses` | Organization course management | Organization admin | YES | Search, selection, import/create dialogs, limits |
| `/dash/users/settings/users` | Member, role and access management | Organization manager | YES | Loading, search/filter, empty, export, destructive confirmation |
| `/dash/org/settings/*` | Organization configuration | Organization admin | YES | Validation, save, restricted and destructive sections |
| `/admin/organizations` | Cross-organization administration | Superadmin | YES | Loading, license error, empty, search and pagination |
| `/admin/users` | Cross-platform user administration | Superadmin | YES | Loading, empty and existing user actions |
| `/admin/analytics` | Existing superadmin analytics | Superadmin | YES | Existing availability/error states |
| `/admin/developers` | Existing superadmin developer tools | Superadmin | YES | Existing authorization and errors |

`/admin` intentionally redirects to `/admin/organizations`, the existing actionable superadmin landing page. No fake KPI dashboard was added.
