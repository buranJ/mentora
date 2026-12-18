# Upstream security backports

Mentora forked LearnHouse at `5a58c3de` (2026-08-23). By 2026-12-18 upstream
`dev` was 668 commits ahead (4 787 files), and a full merge produced 166
conflicts. The decision was to **port security fixes selectively** instead of
merging. Upstream security commits do not cherry-pick onto this base, so each
fix is re-implemented by hand against our code, with a test.

Sources audited (read-only): `a6590c7cf`, `3482e9f56`, `a2558c55e`,
`33ed0d293`, `e2b24854e`, `046acc2b8`, `839f3b45d`, `447c74dbd`, `11fb72f9d`,
plus the `[security]` dependency updates. Fixes whose code does not exist in
our base (upstream AI asset fetch SSRF `593ce339e`, embed bridge `f8525152d`,
LTI, MCP, SSO links, linkify) do not apply.

## Done (branches `security/upstream-backports`, `security/high-backports`)

| Area | Fix | Upstream |
| --- | --- | --- |
| Dependencies | next 16.5.3, sharp, katex, dompurify, postcss, zod, ws, fast-uri, js-yaml overrides; pypdf 6.21.4, anyio, urllib3, pyasn1, soupsieve, opentelemetry | f600f385a + Renovate `[security]` |
| Account takeover | Only the owner (or superadmin) may change a user's email/username | e2b24854e |
| Data leak | Course contributors return an author chip; email only for managers | a2558c55e |
| Data leak | Course export requires UPDATE; never packages submissions or model answers | a6590c7cf |
| Auth | Locked account answers like a wrong password; failures during a lock don't extend it | a2558c55e, 33ed0d293 |
| Access control | Podcast episode files gated like the podcast (publication, usergroups, org/podcast/episode match) | a2558c55e |
| File read | SQL runs mount only code-block databases; symlink-resolved path; SQLite header; no stdlib shadowing | 11fb72f9d, 447c74dbd |
| SSRF / LFI | ffmpeg/ffprobe inputs use `-protocol_whitelist file,pipe` | 447c74dbd |
| Account takeover | Platform reset and magic-login links use the platform URL, never Origin | a2558c55e, e2b24854e |
| Account takeover | Org reset flow is members-only (send and redeem) | e2b24854e |
| Privilege escalation | Role changes, removing Admins/Maintainers, removing all members, deleting/wiping the org are Admin-only; no self role change | a6590c7cf |
| Privilege escalation | RBAC roles apply only through the membership in the target org | a6590c7cf |
| Cache abuse | `/api/revalidate` needs a valid session and an allowlisted tag; no wildcard CORS | 447c74dbd |
| Account takeover | Self-hosted email signups stay unproven until the inbox is proven; a Google/magic-link proof drops an untrusted password and revokes older sessions | 839f3b45d, e2b24854e |
| Privilege escalation | Admin API checks the token's own rights per bucket/action (`users`, `roles` buckets grantable in the UI); token-only buckets capped by the creator's role | 3482e9f56 |
| Privilege escalation | Placeholder creates (`course_x`, …) are scoped to the target org passed by every call site, else no role applies; admin fallback uses `is_org_admin` | a6590c7cf |
| Account takeover | Admin API: `provision_user` answers 409 for existing emails; tokens cannot edit, erase or impersonate shared or privileged accounts, nor change Admin/Maintainer memberships; email change resets verification | a6590c7cf |
| Account takeover | Custom domains must still point at the platform (live DNS, fails closed) before OAuth codes or emailed reset/magic links go to them | a2558c55e |
| Account takeover | Google OAuth `state` is HMAC-signed and verified server-side; the code is bounced only to an org site; token route needs a valid state, checks Origin, returns only the access token | a2558c55e, 447c74dbd |

## Remaining, by severity

Each item names our file(s); the upstream diff is the reference.

### High
None open. Existing API tokens lack the `users`/`roles` buckets, so they lose
the user and role Admin API endpoints until an admin grants those rights.

### Medium
- CSRF middleware not mounted (`app.py`, `security/csrf.py`); constant-time internal-key compare; cookie-only rule. (3482e9f56)
- Auth proxy: cross-site POST to `/api/auth/*` allowed; refresh token in response body; logout via GET (`app/api/auth/[...path]/route.ts`). (447c74dbd, a2558c55e)
- Verification token not bound to the email; email change without re-auth (`services/users/email_verification.py`, `UserUpdate`). (e2b24854e)
- MFA disable allows code replay; 2FA changes don't revoke sessions; Maintainers can reset another admin's factor (`routers/mfa.py`). (e2b24854e, 447c74dbd, a6590c7cf)
- Search/community/podcast listings show usergroup-restricted items (`services/search/search.py`, `communities.py`, `podcasts.py`). (a2558c55e)
- Folders: cross-org content filing, parent from another org, drafts listed, unescaped LIKE (`services/folders/folders.py`). (a2558c55e, 447c74dbd)
- AI refine-session IDOR (`services/ai/base.py`, `routers/ai/*`). (a2558c55e)
- Code submissions trust client `passed`, no size caps (`routers/code_submissions.py`). (a2558c55e)
- Org member reads return full `UserRead`; audit dossier includes other orgs' events (`services/orgs/users.py`, `services/audit/dossier.py`). (a2558c55e)
- Usergroup reads need only READ (`services/users/usergroups.py`). (a2558c55e)
- Contributor self-promotion; `clone_course` needs UPDATE; thumbnail filenames unvalidated (`services/courses/contributors.py`, `courses.py`). (a6590c7cf)
- API token rights not capped by creator; regenerate escalation; superadmin tokens outlive creator status (`services/api_tokens/api_tokens.py`, `security/auth.py`). (447c74dbd)
- Role create/update rights subset checks (`services/roles/roles.py`). (447c74dbd)
- Drafts readable by members; CREATE right edits existing resources (`security/rbac/resource_access.py`). (447c74dbd)
- Boards membership/owner checks (`services/boards/boards.py`). (447c74dbd)
- Block reads skip activity paid/lock/draft gates (`services/blocks/block_types/*`). (447c74dbd)
- Session cookies forwarded to PostHog/Sentry relays (`proxy.ts`). (447c74dbd)
- Same-origin embed iframes with `allow-scripts allow-same-origin` (EmbedActivity, Embed/Webpage/H5P blocks). (447c74dbd)
- Client redirect/URL guards (`services/security/url.ts`, `services/auth/redirects.ts`, …) — 11fb72f9d's web diff applies as-is.
- Maintainers can change org `scripts` (stored JS), slug, email (`services/orgs/orgs.py` `update_org`). (a6590c7cf)
- Spoofable client IP from left-most X-Forwarded-For (`services/security/rate_limiting.py`). (a6590c7cf)
- SSRF guard: IPv4-in-IPv6, DNS rebinding pinning (`services/utils/ssrf_guard.py`, link preview, webhooks). (447c74dbd, 839f3b45d)
- Catch-all CORS regex in multi-tenant mode (`config.yaml`, `security/cors.py`). (3482e9f56)
- Zapier subscriptions lack an admin gate (`routers/integrations/zapier.py`). (a2558c55e)
- Collab accepts placeholder secrets and has no message cap (`apps/collab/src/index.ts`). (a2558c55e)
- `next.config.js` image `remotePatterns: **` makes `/_next/image` an open fetch proxy — restrict to known hosts after checking which `next/image` sources are remote. (a2558c55e)

### Low
Resource limits and rate limits (AI input caps, magic link, link preview, uploads 50 MB / no video/scorm for submissions), reset code `getdel`, pagination clamps, `openapi_url` in production, Dockerfile non-root, email display-name sanitizing, analytics cross-org enrichment, server-owned activity metadata, streamed upload validation, custom-domain token exposure, podcast feed cache poisoning, signup captcha bypass on custom domains. Details in the audited commits.
