# Mentora OSS boundaries

## Deployment model

Mentora runs LearnHouse Community/OSS as one deployment for one school and one
organization. Runtime mode remains `oss`; no Enterprise license, multi-tenancy,
or platform Superadmin account is required.

## Roles and product surfaces

| Mentora role | LearnHouse role | Product surface |
| --- | --- | --- |
| Администратор | Organization `Admin` | `/dash` organization dashboard, courses, members, and organization settings |
| Преподаватель | `Instructor` | `/dash` teaching workspace and permitted course management |
| Студент | `User` | Learner home, courses, lessons, profile, and permitted live lessons |

The organization dashboard uses Community organization-scoped APIs and the
existing permission matrix. Navigation is derived from those permissions:
instructors do not see member administration, organization settings, billing,
or developer controls, and students cannot enter `/dash`.

## Enterprise functionality intentionally not used

The upstream `/admin` route and `ee/superadmin/*` APIs are platform-level,
cross-organization Enterprise functionality. They are not the Mentora admin
workflow. Their existing gate and license enforcement remain unchanged.

Mentora does not copy code from `apps/api/ee`, enable EE mode, add a license,
or bypass any feature gate. The normal product navigation contains no link to
the platform `/admin` surface.

## Community functionality used

- organization-scoped courses, chapters, activities, and assignments;
- organization members, roles, and settings where the current role permits;
- Community authentication and session-based RBAC;
- Mentora LiveSession endpoints and the backend-owned LiveKit token boundary;
- PostgreSQL, Redis, and the existing single-organization routing rewrite.

Dashboard counts and lists are derived from those real organization APIs. No
cross-organization totals or invented business metrics are shown.

## Future limitation

Supporting multiple independent schools would require a separate architecture
and licensing decision. It is not emulated in the current Community deployment.
