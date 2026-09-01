# Instructor UI routes

The existing organization dashboard authorization boundary controls instructor access. The routes below reuse existing RBAC and do not introduce a new teacher domain.

| Route | Purpose | Role | Redesigned | Important states |
| --- | --- | --- | --- | --- |
| `/dash` | Teaching workspace and actionable overview | Instructor / org manager | YES | Loading, no courses, analytics unavailable |
| `/dash/courses` | Managed course catalog, create/import and bulk actions | Instructor with course permission | YES | Loading, empty, search, selection, limits |
| `/dash/courses/course/:id/general` | Course details and publication state | Course contributor | YES | Permission loading, denied, save/publish pending |
| `/dash/courses/course/:id/content` | Module and lesson hierarchy | Course content editor | YES | Reorder, empty structure, new module dialog, save state |
| `/dash/courses/course/:id/access` | Existing course access controls | Course access manager | YES | Permission-gated tab, validation, save |
| `/dash/courses/course/:id/contributors` | Existing contributor management | Contributor manager | YES | Permission-gated tab, empty contributors |
| `/dash/assignments` | Existing assignment workflow | Existing permission holders | YES | Loading and empty state |
| `/dash/users/settings/users` | Organization members | Organization manager | YES | Search, filters, pagination, empty, destructive confirmation |
| `/dash/org/settings/*` | Organization settings | Organization manager | YES | Validation, save and danger-zone states |
| `/live/:sessionuuid` | Teacher classroom | Session instructor | YES | Scheduled, connecting, reconnecting, device failure, ended |

The dashboard stays role-aware through established permissions and feature flags. No separate instructor-only analytics API or invented values were added.
