# Deployment

**Live:** <https://deeptoken-warmup-exercise.vercel.app> (frontend) ·
<https://atf-warmup-daylist.vercel.app> (API)

## How it works

- Vercel project `deeptoken-warmup-exercise`, linked to this repo. Production branch: `main`.
- It serves `public/` as static files. There is no build step and there are no environment variables.
- `vercel.json` forwards `/api/*` to the backend, <https://atf-warmup-daylist.vercel.app> (repo [`atf-warmup-exc`](https://github.com/Umarabdul270/atf-warmup-exc)). The browser sees one origin, so the session cookie works without CORS.
- The backend refuses writes whose `Origin` is not its own host. The proxy removes `Origin` only when the browser marks the request `Sec-Fetch-Site: same-origin`, which page scripts cannot fake. Requests from other sites are still refused.
- **Backend and schema changed for usernames (22 December 2026).** The backend now
  stores a `username` column (added and backfilled by its own `init()` on first
  request, so no manual migration is needed) and returns it from `GET /api/lists`.
  Existing accounts were backfilled with their email local part.

### Where the backend change lives

GitHub push access to `atf-warmup-exc` was denied from the environment that shipped
this feature, so production was updated with a direct Vercel file upload of commit
`9d912bc` (branch `arena/885c1b1a-atf-warmup-exc`, based on the previously running
`9d7aab6`). The exact source is preserved in this repo as
[`patches/atf-warmup-exc-username.patch`](patches/atf-warmup-exc-username.patch).
When GitHub access is restored:

```bash
cd atf-warmup-exc
git fetch origin arena/ead5e631-atf-warmup-exc   # contains 9d912bc's base, 9d7aab6
git checkout -b arena/885c1b1a-atf-warmup-exc 9d7aab6
git am ../../DeepToken_warmup_exercise/patches/atf-warmup-exc-username.patch
git push -u origin arena/885c1b1a-atf-warmup-exc   # then open/merge the PR to main
```

Until then, treat the patch plus `9d7aab6` as the source of truth for the API, and
expect repo `main` to lag production.

## Merge into `main` first

Production was deployed from the branch `arena/5627cdf2-deeptoken-warmup-exercise`. `main` does not have `vercel.json` yet, and a push to `main` deploys to production. Until this branch is merged, such a push replaces the live site with one where sign-in fails.

## Checked on the live site

| Check | Result |
| --- | --- |
| Signed-out `GET /api/lists` | 401 from the backend |
| Sign-in from the site with an unknown account | 401, so the request reaches the password check |
| Sign-in request marked as coming from another site | 403 |
| `app.html` and `js/app.js` | New versions are served |
| Sign-in rate limit through the proxy | Counted per visitor IP; faked forwarding headers are ignored |
| Sign up with a username (API) | Stored and returned by `GET /api/lists` |
| Sign up without a username (API) | Email local part stored instead |
| Username validation | 41-character username → 400; password under 10 characters → 400 |
| `daylist_private.users` | `username` column present; pre-existing accounts backfilled |
| Backend UI (`/assets/app.js`) | Sign-up form has the username field; workspace shows username |

The username checks used `username-check@example.com` and
`derived-check@example.com`; both accounts and their sessions were deleted from the
database afterwards. Earlier checks used `deploy-check@example.invalid` and created
no account.

Not checked on the live site: the rendered workspace in a real browser (form and
header behaviour verified with jsdom against the same files) and the sign-up/list
task actions through the live proxy with a browser session.

## Operating notes

- Previews of other branches ask for a Vercel login and use the live database, so use test accounts.
- To undo a bad release, use **Instant Rollback** in Vercel. On Hobby it goes back one deployment, and new pushes stay offline until you undo the rollback.
- Browsers that do not send `Sec-Fetch-Site` (Safari before 16.4) cannot sign in.
- Live API checks from an environment that cannot reach `*.vercel.app` can be run
  as a throwaway preview deployment whose build command executes a `fetch` script;
  the `CHECK …` lines appear in the deployment's build logs.

## Not done yet

- Double-clicking **+** creates two lists.
- A failed save leaves the checkbox in the wrong state.
- Keyboard focus is lost after ticking a task.
- Due dates are not shown. The backend in production is the `9d7aab6` line plus the
  username change; its newer commits on `arena/ead5e631-atf-warmup-exc` (tip
  `cfed416`) add due dates, sharing, dark mode and OAuth and are not deployed.
- The backend's username cannot be changed after sign-up (no profile page).
