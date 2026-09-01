# Student UI routes

## Authenticated shell

The existing organization layout is the learner shell. It supplies the fixed primary navigation, search, language/profile affordances and the organization-aware route prefix. The Phase 4A styling adds the `mentora-student` scope without changing session, RBAC or navigation behavior.

## Learner routes

| Route | Purpose | Phase 4A treatment |
| --- | --- | --- |
| `/` | Organization learning home | Retains the configurable landing behavior and course data source; shared shell, tokens and responsive frame apply. |
| `/courses` | Catalog / “my courses” discovery | Premium catalog canvas, search field, responsive auto-fill grid, course-card states and existing empty/search results. |
| `/course/:courseuuid` | Course overview | Clear title hierarchy, large media hero, action/progress area, session panel, outcomes and lesson structure. |
| `/course/:courseuuid/activity/:activityid` | Learning player | Focus-friendly page canvas while retaining existing content renderers, completion controls and focus mode. |
| `/live/:sessionuuid` | Live classroom | Mentora dark classroom shell around the existing LiveKit room and controls. |
| `/trail` | Learning progress | Existing route and progress logic are retained; accessible from the primary shell. |
| `/account/*` | Profile and settings | Existing account route and behavior are retained under the shared shell. |

Routes are browser-relative; the established organization proxy adds `/orgs/:orgslug` internally. Components should keep using `getUriWithOrg` rather than constructing organization paths by hand.

## Responsive behavior

- Desktop: page framing stays readable at 1280–1440px; course metadata uses the existing two-column layout.
- Tablet: course grids adapt automatically; controls wrap rather than clip.
- Mobile: page padding is 16px, cards have no hover movement, and the existing mobile navigation/action components remain the source of truth.

## Non-goals

This phase does not alter RBAC, enrollment, payment, progress calculations, backend APIs, LiveKit signaling, media activity internals or the course editor/dashboard UI.
