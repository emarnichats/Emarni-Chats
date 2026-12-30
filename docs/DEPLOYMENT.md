# Deployment (GitHub Pages)

## Requirements

- Static hosting only; no build step and no Node server.
- HTTPS (GitHub Pages provides it) because WebRTC camera/microphone and Firebase Auth require secure contexts.
- Existing Firebase project `emarni-chat`; keep the same `firebase.js` configuration values.

## Files to replace in the repository root

Upload/replace every file from this package in the repository root (the same directory that currently serves `index.html`):

- All user modules: `app.js`, `chat.js`, `feed.js`, `postbox.js`, `call.js`, `board.js`, `people.js`, `profile.js`, `settings.js`, `prefs.js`, `market.js`, `notify.js`, `environment.js`, `envcore.js`, `firebase.js`, `media.js`, `ui.js`, `icons.js`, `style.css`, `index.html`, `sw.js`, plus unchanged sound/calc/brand/ringtone helpers.
- Admin: `admin.html`, `admin.css`, `admin/main.js`, `admin/ui.js`, `admin/data.js`, `admin/charts.js`, `admin/sections/*.js`.
- `database.rules.json`.
- Remove the obsolete root `admin.js` (the new dashboard is `admin/main.js`).

Do **not** remove existing user data from the Realtime Database.

## Firebase Console steps (order matters)

1. **Authentication → Users**: create `infochats@emarni.com` (see `ADMIN_SETUP.md`).
2. **Realtime Database → Rules**: paste `database.rules.json` → Publish.
3. **Realtime Database → Data**: set `admins/<uid> = true` for that account, or provision the `admin` custom claim.
4. **Storage**: do not enable new uploads. Disable the bucket after reviewing legacy URLs; this client no longer imports the Storage SDK.
5. **Authentication → Settings**: ensure email/password sign-in is enabled; leave anonymous sign-in disabled.

## GitHub Pages steps

1. Commit the files to the `main` branch (or the branch used by Pages).
2. Repository → Settings → Pages → Source: Deploy from branch, `main` / root.
3. Wait for the deploy, then hard-refresh (`Ctrl+Shift+R`) to bust the old `style.css`/`firebase.js` caches.
4. Visit `/` for the user app and `/admin.html` for the dashboard.

## Cache and service worker

- `sw.js` stays in the root. After a major release, bump its cache version inside the file so clients fetch new modules.
- Static module URLs in this package use `?v=10` cache-busting where referenced from HTML; keep that pattern if you rename files.

## Rollback

- Revert the commit in Git and redeploy, or restore the previous tag.
- Republish the previous `database.rules.json` if rules changes must roll back; old clients ignore the new optional nodes.
- Keep a JSON export of the database from before the upgrade (Console → Data → export).

## Environment checks after deploy

- User sign-in, message send, group message, post creation with a photo and a short voice note.
- Audio and video call setup between two accounts.
- Admin sign-in, one report resolution, one ad approval, one notification broadcast.
- Mobile viewport (360–430 px wide) for drawer navigation and dialogs.
