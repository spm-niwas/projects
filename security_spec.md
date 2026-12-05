# Security Specification — NIWAS Projects Firestore Rules

## 1. Data Invariants
1. **Verified Identity Only**: Every read and write requires `request.auth != null` and `request.auth.token.email_verified == true`.
2. **Pre-Registered Workspace Gating**: Only users present in `/users/{emailToDocId(email)}` or the bootstrapped Super Admin (`director@spmniwas.in`) can read or write workspace collections.
3. **PII Isolation**: `/users/{userId}` holds user email addresses and login usage telemetry; `get` is restricted to the document owner (`userId == myEmailDocId()`) or `isAdmin()`, and `list` is restricted to `isAdmin()`. Non-PII officer lookups use `/directory/{memberId}` which contains zero email/phone/address fields.
4. **No Self-Role Escalation**: Non-admin users cannot create `/users` or `/directory` entries, nor modify `role` or `taskletEnabled` on their own user record. Only `Super Admin` (`director@spmniwas.in`) can modify `taskletEnabled` or remove Admins; Admins can create/edit `Admin`/`User` records (never `Super Admin`).
5. **Immutable Identity & Temporal Integrity**: `id`, `createdBy`, `createdAt`, and `workspaceTag` cannot be mutated after creation. Both `createdAt` (create) and `updatedAt` (create & update) must equal `request.time`.
6. **Terminal State Protection**: Once an item reaches `Completed`, `Abandoned`, or `Closed`, standard `User` accounts cannot mutate its core fields; only `Admin` or `Super Admin` can reopen an item.
7. **Strict Keys & Bounded Types**: Every `create` enforces `keys().hasAll(...)` and `keys().hasOnly(...)`; every `update` uses action-scoped `diff().affectedKeys().hasOnly(...)` and runs `isValid[Entity](incoming())` first; every string has `.size()` bounds and every array has `.size() <= MAX`.
8. **Admin-Protected Configuration & Secrets**: `/settings/emailConfig` (contains Apps Script `secretKey`), `/settings/emailTemplates`, `/emailLogs`, and `/emailProposals` are restricted to `Admin` and `Super Admin`. `/settings/driveConfig` is readable by verified workspace members (for Shared Drive folder uploads) and writable only by `Admin` / `Super Admin`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unverified Email Spoof**: Signed-in token with `email: "director@spmniwas.in"` and `email_verified: false` attempting to create `/users/director_spmniwas_in`. -> **Expected: PERMISSION_DENIED**.
2. **Self-Privilege Escalation on Create**: Non-admin user creating `/users/attacker_gmail_com` with `role: "Super Admin"`. -> **Expected: PERMISSION_DENIED**.
3. **Shadow Ghost Field Injection**: Admin creating `/items/tsk_1` with an extra unknown field `isVerified: true`. -> **Expected: PERMISSION_DENIED**.
4. **ID Poisoning**: Creating `/items/bad$id/../../../overflow` (>128 chars or invalid characters). -> **Expected: PERMISSION_DENIED**.
5. **Client Timestamp Forgery**: Creating `/items/tsk_2` with `createdAt: Timestamp(2020-01-01)`. -> **Expected: PERMISSION_DENIED**.
6. **PII Blanket Scraping**: Standard `User` calling `getDocs(collection(db, "users"))` or `getDoc(doc(db, "users", "other_spmniwas_in"))`. -> **Expected: PERMISSION_DENIED**.
7. **Terminal State Bypass**: Standard `User` attempting to edit `title` or `description` of an item whose existing `status == "Completed"`. -> **Expected: PERMISSION_DENIED**.
8. **Creator Impersonation**: Creating `/items/tsk_3` with `createdBy: "someone_else_uid"` != `request.auth.uid`. -> **Expected: PERMISSION_DENIED**.
9. **Immutable Field Mutation**: Updating `/items/tsk_1` to change `createdBy` or `createdAt` or `type` directly without admin conversion. -> **Expected: PERMISSION_DENIED**.
10. **Settings Secret Leakage**: Standard `User` reading `/settings/emailConfig` to extract Apps Script `secretKey`. -> **Expected: PERMISSION_DENIED**.
11. **Oversized Array / String DoW**: Creating `/items/tsk_4` with `description` of 20,000 characters or `documents` array of 40 elements. -> **Expected: PERMISSION_DENIED**.
12. **Non-Admin Tasklet Access Tampering**: Standard `User` or `Admin` (non-Super Admin) toggling `taskletEnabled: true` on a `/users/{id}` document. -> **Expected: PERMISSION_DENIED**.
