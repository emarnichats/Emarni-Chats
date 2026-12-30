# Data Migration & Backward Compatibility

## No destructive migration

This upgrade adds paths and changes write mechanics; it does not move or delete existing data. Existing nodes remain valid under the new rules:

- `users/<uid>/profile`, `userAccounts/<uid>`, `userDirectory/<emarniId>`
- `friendships`, `friendRequests`, `sentRequests`
- `privateRooms/<rid>/members|messages|reactions`
- `groups/<gid>`, `groupMessages/<gid>`, `groupReactions/<gid>`, `userGroups/<uid>`
- `posts/<pid>`, `postLikes/<pid>`, `postComments/<pid>/<cid>/replies/<rid>`
- `adoptions/<id>`, `adoptionRequests/<petId>/<uid>`
- `adRequests/<uid>/<aid>`, `ads/<aid>`
- `reports/<id>`, `moderationArchive/<id>`
- `callRooms/<rid>`, `userCalls/<uid>/<rid>`
- `noticeAcks/<uid>`, `banned/<uid>`, `_health/<uid>`

## New paths introduced

| Path | Written by | Purpose |
|---|---|---|
| `mediaLibrary/<uid>/<key>` | user clients (compressed) | Supported image/audio records |
| `presence/<uid>` | clients + `onDisconnect` | Online status and last seen |
| `adminAudit/<pushKey>` | admin client | Immutable action log |
| `moderation/<uid>` | admin | Suspension/restore state with reason and by/at |
| `callHistory/<rid>` | call client on hangup | Metadata only; no audio/video |
| `notifications/<nid>`, `userNotifications/<uid>/<nid>` | admin client | Broadcast/targeted announcements |
| `adminSettings/<section>` | admin | Platform preferences |
| `adminThemes` | admin | Theme availability and default |
| `admins/<uid>` | operator/console | Server-enforced allowlist |

## Compatibility notes

- Preference store migrated from `emarni-prefs-v2` to `emarni-prefs-v3`: old `dark` → `blackred`, `light` → `whitered`, `auto` → `weather`; nothing user-owned is removed.
- Legacy `uploadFile(...)` and `deleteFile(...)` exports are retained; `deleteFile` only removes `mediaLibrary/...` paths and never touches legacy URLs.
- Old message media fields (`fileURL`) remain readable; new writes use `mediaId`/`fileId` pointing at database records. Rules accept both shapes on message children.
- Group and call record shapes are unchanged; admin modules read the same nodes the user app writes.

## Rollback

Keep the previous build in a Git tag or a second GitHub branch. To roll back: restore the previous files and the previous `database.rules.json`. No new node is required to roll back; optional new nodes can be ignored by the old client.

## Pre-deployment checklist

1. Back up the Realtime Database (Console → Data → export JSON) before publishing new rules.
2. Publish `database.rules.json` before opening `admin.html` so admin reads succeed.
3. Provision the admin UID (see `ADMIN_SETUP.md`) before the first admin sign-in.
4. Confirm the Storage bucket is disabled or empty of new uploads; do not delete historical URLs until legacy media usage has been reviewed.
