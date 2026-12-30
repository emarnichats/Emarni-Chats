# Security Model

## Boundaries

1. **Firebase Authentication** identifies every user. Anonymous sign-in is disabled on this project; the legacy `signInWithCustomToken` helper remains present but unused by normal flows.
2. **Realtime Database Security Rules** are the enforcement layer. The admin UI only removes clutter; it never authorizes data access.
3. The privileged email constant lives in `firebase.js` (`ADMIN_EMAIL`) as a **second gate**; it is not a substitute for rules.

## Admin condition in rules

Admin reads:

```
auth.token.admin === true || root.child('admins').child(auth.uid).val() === true
```

Admin writes (administration, moderation, settings, audit, notifications, payments verification) additionally require:

```
auth.token.email === 'infochats@emarni.com'
```

The old hardcoded `abid@gmail.com` reference was removed from every rule path.

## Path protection summary

| Path | Read | Write |
|---|---|---|
| `admins/<uid>` | allowlisted admin | allowlisted admin + exact email; boolean only |
| `banned/<uid>`, `moderation/<uid>` | admin | admin only |
| `users/<uid>`, `userAccounts/<uid>` | owner or admin | owner |
| `userDirectory/<emarniId>` | authenticated | owner record |
| `friendships`, `friendRequests`, `sentRequests` | participant/admin | participant on accepted request |
| `privateRooms/<rid>/messages` | member/admin | member; banned users blocked; owner of message for delete |
| `groups/<gid>`, `groupMessages/<gid>` | member/admin | member; admin for moderation patches |
| `posts`, `postComments`, replies | authenticated | author or admin; banned blocked |
| `postLikes/<pid>/<uid>` | authenticated | self only |
| `mediaLibrary/<uid>/<key>` | owner/admin | owner; admin cleanup; record validated (`ownerUid`, string `data`, `size < 260 000`) |
| `adoptions`, `adoptionRequests` | authenticated/owner/admin | owner or admin; banned blocked |
| `adRequests/<uid>/<aid>` | owner/admin | owner while pending; admin for decisions |
| `ads/<aid>` | authenticated | admin only |
| `reports/<rid>` | admin | reporter on create; admin on disposition |
| `moderationArchive/<aid>` | admin | author of deleted message or admin delete |
| `callRooms/<rid>` | participant/admin | participant; admin cleanup |
| `callHistory/<rid>` | participant/admin | participant or admin |
| `notifications`, `userNotifications/<uid>/<nid>` | admin/owner | admin broadcast; owner may mark read |
| `adminSettings/<section>`, `adminThemes` | admin | admin + exact email |
| `adminAudit/<id>` | admin | admin, `adminUid === auth.uid` |
| `presence/<uid>` | authenticated | owner or admin |
| `_health/<uid>` | owner/admin | owner |

## Privacy and moderation notes

- Reading a conversation from Messages Management calls `logAdminOpen(scope, id)`, recording admin UID, conversation ID and reason in `adminAudit`.
- Reported posts, users and groups carry `reports/*`; dispositions (`under_review`, `resolved`, `dismissed`) and internal notes are preserved.
- Passwords, tokens and password resets never appear in exports. CSV/JSON exports contain counts, statuses and non-sensitive metadata only.
- Failed client sign-ins are not readable from the database; monitor them in the Firebase Authentication console (the Security page states this limitation explicitly).

## Recommended live test matrix (also see TESTING_REPORT.md)

1. Unauthenticated browser session: `admin.html` shows the login gate; direct reads of `adminAudit`/`adminSettings` are denied by rules.
2. Normal user signs in: dashboard URL shows `no`/`email`; writes to `moderation` and `adminSettings` denied.
3. Admin signs in: all sections load; suspend/restore, hide post, approve ad, send notification create audit entries.
4. Sign out, refresh: gate returns; signed-in user refresh restores session, section, theme and sidebar state.
5. Suspended user attempts to post or message: rules block via `banned/<uid>`.
6. Non-owner cannot write another user's `users/<uid>` or `mediaLibrary/<uid>`.
7. Payment verification button changes only after a human clicks verify; rejected/unverified ads show the unverified badge.
