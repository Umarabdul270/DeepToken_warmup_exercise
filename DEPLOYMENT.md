# Deployment

**Live:** <https://deeptoken-warmup-exercise.vercel.app> (deployed 22 December 2026)

## How it works

- Vercel project `deeptoken-warmup-exercise`, linked to this repo. Production branch: `main`.
- It serves `public/` as static files. There is no build step and there are no environment variables.
- `vercel.json` forwards `/api/*` to the existing backend, <https://atf-warmup-daylist.vercel.app> (repo [`atf-warmup-exc`](https://github.com/Umarabdul270/atf-warmup-exc)). The browser sees one origin, so the session cookie works without CORS.
- The backend refuses writes whose `Origin` is not its own host. The proxy removes `Origin` only when the browser marks the request `Sec-Fetch-Site: same-origin`, which page scripts cannot fake. Requests from other sites are still refused.
- The backend code and database schema were not changed. Accounts are shared with the backend's own UI.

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

The checks used the address `deploy-check@example.invalid`. No account was created.

Not checked on the live site: sign-up and the list and task actions with a real account. All of them passed locally, against the backend version now in production with a stand-in for the Vercel proxy.

## Operating notes

- Previews of other branches ask for a Vercel login and use the live database, so use test accounts.
- To undo a bad release, use **Instant Rollback** in Vercel. On Hobby it goes back one deployment, and new pushes stay offline until you undo the rollback.
- Browsers that do not send `Sec-Fetch-Site` (Safari before 16.4) cannot sign in.

## Not done yet

- Double-clicking **+** creates two lists.
- A failed save leaves the checkbox in the wrong state.
- Keyboard focus is lost after ticking a task.
- The sign-up form does not say that passwords need at least 10 characters.
- Due dates are not shown. The backend in production is an older version without due dates or sharing. Its newest commit, `cfed416`, adds both, and this frontend's sign-up, list and task actions passed against it locally.
