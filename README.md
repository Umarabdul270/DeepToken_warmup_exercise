# Daylist — DeepToken warmup exercise

Daylist is a small to-do workspace: sign up, create lists, add tasks, tick them off.

**Live:** <https://deeptoken-warmup-exercise.vercel.app>

**Video Demo:** <https://drive.google.com/file/d/1o33Qn33YPtleQfkzPydATC67MtfLCF9d/view?usp=drive_link>

This repository is the **frontend** (static files plus a Vercel proxy). The API is a
separate app, [`Umarabdul270/atf-warmup-exc`](https://github.com/Umarabdul270/atf-warmup-exc),
and data lives in Supabase PostgreSQL. Operational details, live checks and rollback
notes are in [DEPLOYMENT.md](DEPLOYMENT.md).

## Repository layout

| Path | Purpose |
| --- | --- |
| `public/index.html`, `public/js/auth.js` | Sign in / sign up page |
| `public/app.html`, `public/js/app.js` | The workspace (lists and tasks) |
| `public/css/style.css` | Styles for both pages |
| `vercel.json` | Serves `public/`, proxies `/api/*` to the backend, security headers |
| `scripts/dev.js` | Local server: static files + `/api` proxy (mirrors `vercel.json`) |
| `patches/atf-warmup-exc-username.patch` | Backend username change, preserved as a patch (see DEPLOYMENT.md) |

There is no build step and no environment variable: the deployable output is
`public/` itself.

## Sign-up onboarding: username

- The sign-up form collects a **Username** (1–40 characters, required) next to the
  email and password (at least 10 characters — the form says so while signing up).
  The field appears only in sign-up mode; signing in needs just email and password.
- The workspace header displays the **username**, not the email address. The email
  stays the sign-in identifier and is not shown in the workspace.
- The backend stores the username on the account and returns it from
  `GET /api/lists`, so the name follows the account to any device.
- The API treats `username` as optional for compatibility: a sign-up without one
  stores the email local part instead (e.g. `ada@example.com` → `ada`), and accounts
  that existed before the column was added were backfilled the same way.

## API contract (cookie session)

All routes are same-origin through the proxy. Errors are `{ "error": "…" }`.

| Route | Body | Success |
| --- | --- | --- |
| `POST /api/auth/signup` | `{email, password, username?}` | `200 {email, username}` + session cookie |
| `POST /api/auth/login` | `{email, password}` | `200 {email}` + session cookie |
| `POST /api/logout` | — | `200 {ok:true}` |
| `GET /api/lists` | — | `200 {email, username, lists:[…]}` |
| `POST /api/lists` | `{name}` | `201 {id}` |
| `PATCH` / `DELETE /api/lists/:id` | `{name}` (PATCH) | `200 {ok:true}` |
| `POST /api/lists/:id/items` | `{text}` | `200 {ok:true}` |
| `PATCH` / `DELETE /api/lists/:id/items/:itemId` | `{done}` or `{text}` (PATCH) | `200 {ok:true}` |

Notable responses: `400` validation (including username > 40 characters and
passwords under 10 characters on sign-up), `401` no session or wrong password,
`403` cross-site write or non-JSON mutation, `409` email already registered,
`429` more than 30 auth attempts per IP per 15 minutes.

## Recreate and deploy

You need Node 22+, a GitHub account, a Vercel account and a Supabase account.

### 1. Database (Supabase)

1. Create a Supabase project and open **Connect → Database**; you only need the
   `POSTGRES_URL` connection string.
2. No manual schema work is required: on its first request the backend creates its
   own schema (`daylist_private.users | sessions | lists | items | attempts`,
   including the `username` column and a backfill from the email local part).
   For reference, `users` is `(id text PK, email text unique, salt text, password
   text, username text)` with password hashes stored as scrypt hex.

### 2. Backend (`atf-warmup-exc`)

```bash
git clone https://github.com/Umarabdul270/atf-warmup-exc
cd atf-warmup-exc
npm ci
npm test          # account/list/task lifecycle + username, runs on in-memory SQLite
npm start         # http://localhost:3000 (SQLite file) — or set POSTGRES_URL for Postgres
```

To deploy: create a Vercel project for the repo (framework **Express**, no build
command), set `POSTGRES_URL` (and optionally `POSTGRES_CA_CERT`) in the
**Production** environment, and push. The API answers at the project's
`*.vercel.app` domain. Production currently runs
<https://atf-warmup-daylist.vercel.app>.

### 3. Frontend (this repo)

```bash
git clone https://github.com/Umarabdul270/DeepToken_warmup_exercise
cd DeepToken_warmup_exercise
```

1. Point `vercel.json` (`dest`) at **your** backend URL — both `/api/(.*)` routes.
2. Create a Vercel project for the repo with output directory `public` and no
   build command, then push or run `vercel --prod`. No environment variables.
3. The proxy forwards `/api/*` to the backend and removes the `Origin` header
   only when the browser marks the request `Sec-Fetch-Site: same-origin`. That
   lets the backend's same-origin check pass while cross-site writes stay
   refused. (Browsers without `Sec-Fetch-Site`, i.e. Safari before 16.4, cannot
   sign in.)

### 4. Run both locally

```bash
# terminal 1 — backend (SQLite by default, no config needed)
cd atf-warmup-exc && npm ci && npm start

# terminal 2 — frontend with the same proxy behaviour as production
node scripts/dev.js                          # http://localhost:8080
BACKEND_URL=http://127.0.0.1:3000 PORT=8080 node scripts/dev.js   # explicit
```

Open <http://localhost:8080>, sign up with a username, and the workspace header
shows it.

### 5. Verify a deployment

- `npm test` in the backend repo.
- Sign up with a username → the workspace header shows that username, not the email.
- Signed-out `GET /api/lists` returns `401`; a mutation with a foreign `Origin`
  returns `403`.

## Known gaps

Double-clicking **+** creates two lists; a failed save leaves a checkbox flipped;
keyboard focus drops after ticking a task; list rename/edit use `prompt()`; there
is no due-date or sharing UI in this frontend. Tracked in
[DEPLOYMENT.md](DEPLOYMENT.md).
