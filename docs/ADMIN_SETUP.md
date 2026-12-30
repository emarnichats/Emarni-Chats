# Admin Account Setup

## Principle

The admin password **never** appears in frontend code, READMEs or database records. The account is created in Firebase Authentication; privilege comes from the server-side allowlist or a custom claim. The dashboard additionally requires the signed-in email to equal `infochats@emarni.com`.

## Steps

### 1. Create the account

Firebase Console → **Authentication** → **Users** → Add user:

- Email: `infochats@emarni.com`
- A strong password chosen by the operator (store it in a password manager; it is not written in this repository).

### 2. Authorize the UID (one of two equivalent options)

**Option A — Realtime Database allowlist (recommended for this deployment, no Functions required)**

Realtime Database → Data → add:

```
admins
  └─ <UID of infochats@emarni.com>: true
```

`<UID>` is the value shown next to the user in Authentication → Users. The published rules grant admin write only when `admins/<uid> === true` **and** the token email matches `infochats@emarni.com`.

**Option B — Custom claim (requires the Blaze plan or a trusted admin script)**

Set `admin: true` on the user token from a trusted server (Firebase Console > Authentication > Claims via a Functions call, or the Admin SDK). The rules accept `auth.token.admin === true`; the dashboard still verifies the exact email.

### 3. Publish security rules

Realtime Database → Rules → paste the full `database.rules.json` from this package → **Publish**.

### 4. Sign in

Open `admin.html`, sign in with `infochats@emarni.com`. The session persists (Firebase Auth persistence), so browser refreshes restore the dashboard, section, theme and sidebar state without re-login.

## What each admin status code means (shown on the deny screen)

| Code | Meaning | Fix |
|---|---|---|
| `ok` | Allowlisted/claimed and correct email | No action |
| `no` | Not in the allowlist and no claim | Set `admins/<uid> = true` or add the claim |
| `email` | Allowlisted but email differs | Sign in with `infochats@emarni.com`; never promote a different email |
| `rules` | Rules cannot be read (not published or restrictive) | Publish `database.rules.json` |

## Lock-down checklist

- No ordinary user can write `admins`, `adminAudit`, `adminSettings`, `adminThemes`, `moderation`, `notifications`, or `mediaLibrary` except their own media.
- Ordinary users cannot change their own `banned`/`moderation` status (admin-only writes).
- The dashboard UI hides controls, but the **security rules** are the real boundary; do not rely on UI hiding.
- Revoke access by removing `admins/<uid>` (or the claim); the next token refresh loses privileges.
