# UniTrack Security Specification (`security_spec.md`)

## Data Invariants
1. **Default Deny**: All paths not explicitly allowlisted reject all reads and writes.
2. **Identity Isolation**: Every user's private profile (`/users/{userId}/private/profile`) and synced workspace (`/users/{userId}/workspace/state`) can only be read, created, updated, or deleted by the authenticated owner whose `request.auth.uid == userId` and `request.auth.token.email_verified == true`.
3. **Zero Blanket Reads / List Scraping**: No `allow list` rules are enabled on `/users`, `/private`, or `/workspace`. Direct single-document `get` access is strictly scoped to the owner.
4. **Immutable Ownership & Timestamps**: `uid` / `ownerId` must match `request.auth.uid` on create and remain identical on update. `createdAt` is immutable after creation and must equal `request.time` on create; `updatedAt` must equal `request.time` on every create and update.
5. **Bounded Types & Strict Keys**: Every string enforces a `.size()` limit; `subjects` list enforces `.size() <= 60`; shadow fields are rejected with `hasOnly()`.

## Dirty Dozen Adversarial Payloads (All Must Be Denied)
1. **Unauthenticated read** of `/users/alice/private/profile`.
2. **Cross-user read** of `/users/alice/private/profile` while authenticated as `bob`.
3. **Unverified email write** creating `/users/alice/private/profile` with `email_verified: false`.
4. **Identity spoofing on create**: `bob` writes `/users/alice/private/profile` with `uid: "alice"`.
5. **Shadow field injection on profile create**: includes extra key `isAdmin: true`.
6. **Role escalation on profile update**: adds `role: "admin"` via `affectedKeys()`.
7. **Oversized displayName**: string longer than 100 chars.
8. **Malformed path ID**: `/users/bad$id!!/workspace/state` fails `isValidId()`.
9. **Owner mutation on workspace update**: changing `ownerId` from `"alice"` to `"bob"`.
10. **Client-spoofed timestamp**: setting `updatedAt` to a past client timestamp instead of `request.time`.
11. **Unbounded subjects array**: `subjects` list with 61+ entries.
12. **List query scraping**: listing `/users/alice/private` or `/users`.
