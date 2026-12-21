---
name: firebase-gemini-sync
description: >-
  Firestore data layout, Option B Google Sign-In write gating, one-time server-confirmed
  /parks seeding, separated /members/{memberUid} docs, bootstrap write guard, and single
  Gemini key source of truth for Coast to Coasters. Load whenever modifying Firestore
  sync, auth, settings persistence, or Gemini key handling.
---

# Firebase & Gemini Sync Contract

## 1. Firestore Document Topology
- **`/parks/{parkId}`**: Live master catalog (46 parks, embedded coasters). `src/data/initialCatalog.json` is strictly a read-only one-time initial seed + signed-out fallback.
  - Seed ONLY via an atomic `writeBatch` after a server-confirmed empty snapshot (`snapshot.empty && !snapshot.metadata?.fromCache`).
  - Never seed from cached empty snapshots, and never overwrite existing park documents.
- **`/households/{householdId}`**: Shared settings document ONLY (`id`, `name`, `gemini_api_key`, `home_base`, `preferences`).
  - Never store `members` or `credits` on the household settings document.
- **`/households/{householdId}/members/{memberUid}`**: Per-member profile and ride log (`uid`, `displayName`, `email`, `credits`).
  - Isolates each member's ride log to eliminate cross-phone write collisions while allowing both verified household emails read/write access (one-phone His-and-Hers logging).
- **`/trips/{tripId}`**: Household trip plans scoped by `household_id`.

## 2. Option B Auth & Write Gating
- When Firebase is configured and signed out (`authUser === null`), browsing is strictly read-only with `SIGNED_OUT_HOUSEHOLD` (`members: []`, `credits: {}`) — never show placeholder members or a `"Log Both"` button.
- Every cloud write (`logCredit`, `removeCreditRide`, `updateCreditMeta`, `updateHouseholdSettings`, `updateMemberDisplayName`, `saveTrip`, `deleteTrip`) must pass `requireReadySession()`, awaiting bootstrap readiness (`settingsReady && memberReady`) so partial writes can never create incomplete documents.
- Use `writeBatch` when logging rides across multiple real members so writes succeed or fail atomically.

## 3. Single Gemini Key Source of Truth
- In Firestore mode, `/households/{householdId}.gemini_api_key` (backed by Firestore's IndexedDB offline cache) is the sole source of truth.
- Never mirror `gemini_api_key` into `window.localStorage` from `firestoreTransport.ts`. Keep defensive `clearStoredGeminiKey()` on `signOut()`.

## 4. Security & Error UX
- Map `permission-denied` Firestore errors to a clear household-authorization message directing the user to sign out and sign in with an authorized account.
- Dispose active session listeners and reject pending readiness promises cleanly on sign-out (attaching a no-op `.catch(() => {})` on the internal promise to prevent unhandled rejection warnings).
