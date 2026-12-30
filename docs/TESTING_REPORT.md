# Testing Report — EMARNI v10

Honest status: this package was validated **offline in source form**. Live Firebase behavior (writes under published rules, presence timing, WebRTC media, actual device pushes) must be completed in the Firebase project before production sign-off. No test below claims a live connection that was not performed.

## A. Automated/static checks performed in this package

| Check | Method | Result |
|---|---|---|
| All JavaScript modules parse as ES modules | `node --check` on every `.js` file copied as `.mjs` with `{"type":"module"}` | Pass — 0 syntax errors |
| `database.rules.json` | `JSON.parse` | Pass — valid JSON |
| Forbidden SDK symbols (`getStorage`, `uploadBytes`, `getDownloadURL`, `deleteObject`, `firebase-storage`, Firestore, Supabase/Mongo/Cloudinary strings) | Repo-wide grep | Only documentation/comment/error-copy strings remain; no Storage import in `firebase.js` |
| Admin module exports used by sections exist in `firebase.js` | Cross-reference of watchers/actions | Pass for all called functions listed below |
| No admin password or secret in frontend source | Scan of strings/assignments | Pass — password only entered on the login form; `ADMIN_EMAIL` constant only |
| Required dashboard sections present | `admin/sections/` listing | 19 modules covering every sidebar item |
| Rules reference only existing paths | Path audit against `firebase.js` writes | Pass; no rules for removed Storage bucket |

### Functions cross-checked between dashboard and `firebase.js`

`watchUserDirectory`, `watchPresence`, `watchModeration`, `watchPath`, `adminGetFriendships`, `adminGetUserGroups`, `watchAllPosts/Reports/AdRequests/Ads/Adoptions/AdoptionRequests/Groups/MediaLibrary/Notifications/CallRooms/CallHistory/AdminAudit/AdminSettings/AdminThemes`, `setModerationState`, `adminDeleteUserData`, `setReportStatus`, `addReportNote`, `adminSetGroupFlag`, `adminDeleteGroup`, `adminSetPostHidden`, `adminDeletePost`, `setAdPaymentVerified`, `adminRejectAd`, `setAdPaused`, `extendAd`, `removeAd`, `adminSetAdoptionFlag`, `adminDeleteAdoption`, `removeAdoptionRequest`, `pruneStaleCallRooms`, `sendAdminNotification`, `saveAdminSettings`, `saveAdminThemes`, `runHealthCheck`, `saveMediaRecord`, `getMediaRecord`, `deleteFile`, `logAdmin`, `logAdminOpen`, `checkAdmin`, `signInEmail`, `sendResetEmail`, `signOutAccount`, `establishPresence`.

## B. Functional checks to run against the live project (PART 25 matrix)

| # | Requirement | How to verify | Status |
|---|---|---|---|
| 1 | Normal user login | New/existing user signs in on `/` | Pending live |
| 2 | Admin login with `infochats@emarni.com` | Sign in at `/admin.html` after allowlist provisioning | Pending live |
| 3 | Unauthorized admin access | Ordinary user opens `/admin.html` → deny screen; rules reject admin paths | Pending live |
| 4 | Session persistence | Refresh after sign-in; session and dashboard restore | Pending live |
| 5 | Browser reload persistence | Refresh restores section, theme, sidebar state and search/filter | Pending live |
| 6 | Dashboard navigation | Open every sidebar item; each renders data or a correct empty state | Pending live |
| 7 | User management | Search, filter, open profile, suspend, restore, send notification, reset email | Pending live |
| 8 | Reports management | Open report, mark under review, resolve, dismiss, add note | Pending live |
| 9 | Post management | Filter types, view, hide, restore, delete (confirm dialog) | Pending live |
| 10 | Advertisement approval | Approve/reject, verify payment only manually, pause/resume/extend/remove | Pending live |
| 11 | Theme switching | Four themes switch without reload; persist on refresh | Pending live |
| 12 | Settings persistence | Change a setting; reload; value read from `adminSettings` | Pending live |
| 13 | Realtime Database permissions | Rules Simulator: anonymous/non-admin denied on protected paths; admin allowed | Pending live |
| 14 | Mobile responsiveness | 360–430 px viewport: drawer, tables, dialogs, forms usable | Pending live |
| 15 | Existing messaging | Private and group sends, reactions, delete, report | Pending live |
| 16 | Audio/video calls | Two peers ring, connect, hang up; history metadata appears; no media in DB | Pending live |
| 17 | Post creation | Text post; photo compressed record; voice note under cap; video rejected | Pending live |
| 18 | Media size validation | Oversized image/voice note rejected with clear message; progress indicator shown | Pending live |
| 19 | Notification functionality | Targeted message to one user; broadcast asks confirmation; history shows recipients | Pending live |
| 20 | Audit trail | Login/logout and each privileged action appear in Audit Logs | Pending live |
| 21 | Existing data preservation | Pre-upgrade profiles, messages, posts, ads and pets still visible | Pending live (backup first per MIGRATION.md) |

## C. Known limits stated honestly

- Broadcast recipients are written in a conservative client-side batch (first 800 directory entries per send). Scale beyond that with a trusted Cloud Function in a later phase.
- No Cloud Storage usage means videos are not hosted; the composer rejects video/file attachments and says so clearly.
- Rules Simulator/console Auth failure logs cannot be read from this client; failed sign-in monitoring remains a Console task.
- Firebase billing and Cloud Storage usage figures are not shown because the client database cannot report them.
- Call audio/video are peer-to-peer; the console shows signalling and history only and records nothing.

## D. Release gate

Do not mark production-complete until section B items 2, 3, 4, 13, 15, 16 and 21 pass on the live project. Keep the pre-upgrade database export until those checks are signed off.
