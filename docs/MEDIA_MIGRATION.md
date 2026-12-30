# Media Migration (Realtime Database Only)

## Architecture decision

Firebase Cloud Storage, Firestore and every external file host are removed from application code. Supported small media lives in the Realtime Database:

```
mediaLibrary/<uid>/<pushKey>
  kind: "image" | "audio"
  mime, name, size, width?, height?
  data: "<data URL>"
  ownerUid, createdAt
```

`firebase.js` exposes `saveMediaRecord({ file, kind, maxSide, capBytes, onProgress })`, `getMediaRecord(path)`, `watchMediaLibrary(cb)` and `deleteFile(path)`. The legacy `uploadFile(folder, file, onProgress)` wrapper still exists for old callers and now routes to `saveMediaRecord`.

## Limits (conservative for RTDB payloads)

| Media | Rule |
|---|---|
| Feed/chat image | max side 1280 px, compressed under ~230 KB, canvas quality retry loop |
| Avatar | max side 420 px, under ~120 KB |
| Cover photo | max side 1080 px, under ~200 KB |
| Voice note / audio | under ~140 KB binary (roughly 30 seconds at low rate) |
| Video, documents, large files | rejected with a clear message; no upload attempt |

The media validation in `database.rules.json` rejects a record whose `size >= 260 000` or whose payload is not a string `data`.

## Compression and progress

- Images: `canvas` resize → JPEG/WEBP quality steps until the size cap is met → data URL.
- Audio: read as data URL after the size pre-check; progress callbacks drive existing upload indicators.
- Failed uploads surface `friendlyError` text; unsupported types name the reason (video/files unsupported on this plan).
- Broken or empty records appear in Media Management with a preview error state instead of silently disappearing.

## Legacy data policy

- Existing records that reference old hosted URLs (`photoURL`, `imageURL`, `mediaURL` starting with `http`) are **displayed read-only** in profiles, feed and ads.
- Migration code never deletes legacy URL references; old Storage paths are not written or removed by this client.
- New uploads always create `mediaLibrary/...` records; older references coexist until the operator retires the Storage bucket from the Firebase Console.
- Disable the Cloud Storage bucket rather than deleting user content: Firebase Console → Storage → Settings → disable. Remove bucket rules after confirming no legacy URLs are referenced.

## Database load guidance

- Media Management counts records and bytes from metadata; it does not stream every payload to render tables.
- Previews load one record on demand.
- If voice-note or image growth exceeds database write limits, move large media to an approved server-side store in a later phase; this package deliberately does not add one.

## Cleanup actions

- Admin → Media → Remove deletes only `mediaLibrary/<uid>/<key>` and writes an audit entry.
- Old moderation/archive records are handled under Database Management (30-day purge confirmation).
