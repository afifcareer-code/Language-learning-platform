# Accounts

`AUTH_MODE=accounts` turns on email and password sign-in. The default, `single`,
keeps the original behaviour (one local learner, no sign-in), so existing installs
do not change.

- **Data model**: `accounts` (email, password hash, one learner each) and
  `account_sessions` (SHA-256 of the cookie token, expiry). All learning data is
  already keyed by learner, so accounts are isolated from each other.
- **First account**: takes over the original local learner when nobody owns it, so
  progress made before enabling accounts is kept. Later accounts get a new learner.
- **Guests**: "Continue as guest" on the log in and sign-up pages starts an account with the role
  `guest`: a new learner, a placeholder address on `@guest.invalid` and no password, reachable only
  through the session cookie. Signing up turns the same account into a full one, so progress is kept.
  Ending guest mode or logging in to another account deletes the guest and its progress. Guests whose
  30-day session has expired are deleted, a few at a time, when a new guest starts.
- **Passwords**: scrypt with a per-password salt (Node `crypto`, no extra service or
  dependency); at least 10 characters. Unknown emails take the same time as wrong
  passwords.
- **Sessions**: random 256-bit token in an `httpOnly`, `sameSite=lax` cookie
  (`secure` when the proxy sends `x-forwarded-proto: https`), valid 30 days, deleted on
  log out.
- **Rate limit**: 10 attempts per 15 minutes per address (and email for log in; starting as a guest counts too), kept
  in memory per process. Behind several processes, add a limit at the proxy as well.
- **Roles**: every account is a `learner` except admins. The first admin is created on start from
  `ADMIN_EMAIL` + `ADMIN_PASSWORD` (at least 10 characters; the password is hashed and never logged).
  If the account already exists it is made admin and keeps its own password. Remove `ADMIN_PASSWORD`
  after the first start. Admins get the **admin area** at `/admin` (also linked from Settings); the backup
  endpoints answer 401 without a session and 403 for a learner, and are absent (404) in single mode.
- **Admin area** (`/admin`): overview of the last 7 days, accounts (search, progress, set a new
  password, sign out everywhere, give or take the admin role), content per level with the most missed
  items, and backup. Signed-out visitors are sent to log in; anyone else who is not an admin gets a 404. Every page and server action checks the role itself (`requireAdminPage`). Admins cannot change
  their own role, so one always remains. Accounts are never deleted here.
- **APP_SECRET**: when set, session tokens are stored as an HMAC keyed by it instead of a plain
  SHA-256. Keep it stable; changing it signs everyone out. `APP_URL` starting with `https://`
  marks cookies Secure even behind a proxy that does not send `x-forwarded-proto`.
- **Backup**: see [docs/MIGRATION.md](../MIGRATION.md).
- **Google**: "Continue with Google" appears when `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are set.
  Register `<APP_URL>/api/auth/google/callback` as an authorised redirect URI. Accounts are found by
  Google's id (`accounts.google_id`), else by the email Google has verified, else created. The first
  Google sign-in to an account that had a password removes that password and signs out its devices,
  because signing up never proved who owns the address. A guest becomes the new account and keeps its
  progress. `/privacy` describes this for visitors.
- **Not included yet**: password reset, email verification, deleting an account.
  Without email sending, a forgotten password is replaced by an admin in the admin area.
- Serve over HTTPS in production. No Docker is required: this runs in the same Node
  process and database as the rest of the app.
