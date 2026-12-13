# Fixzeo.Shared

Code used by more than one Fixzeo app, published as npm packages to GitHub Packages:

| Package | What it holds |
|---|---|
| `@fixzeo/shared` | Domain rules with no UI: money in paise, phone numbers, booking slots, constants |
| `@fixzeo/ui-tokens` | Colours, spacing, type |
| `@fixzeo/ui` | Shared React Native components, logo, service art |
| `@fixzeo/i18n` | English, Hindi and Telugu strings |
| `@fixzeo/api-client` | Supabase and dev clients, auth, booking and provider calls |
| `@fixzeo/app-shell` | App frame and screens both apps use: sign-in, onboarding, shared booking pieces |

The packages ship TypeScript source; the apps' bundlers compile it.

## Work on it

Needs Node 22.13 or later.

```powershell
npm install
npm run typecheck
npm test
```

## Release

Raise `version` in the changed packages (and in packages that depend on them), commit and push, then
push a tag such as `v0.2.0` (`git tag v0.2.0; git push origin v0.2.0`). The publish workflow typechecks,
tests and publishes each package whose version is not on GitHub Packages yet; the others are skipped. The apps pick up a release by raising the `@fixzeo/*` version in `ui/package.json`.

## The other Fixzeo repos

| Repo | What it holds |
|---|---|
| `Fixzeo.UI` | customer app (Expo) |
| `Fixzeo.Provider.UI` | provider app (Expo) |
| `Fixzeo.Admin` | staff dashboard (Next.js) |
| `Fixzeo.Web` | public website (Next.js) |
| `Fixzeo.Shared` | shared packages (`@fixzeo/*`, published to GitHub Packages) |
| `Fixzeo.API` | database (Supabase migrations, tests) and the customer app's Edge Functions |
| `Fixzeo.Provider.API` | the provider app's Edge Functions |

Clone them side by side (e.g. `C:\dev\worklyf\<repo>`). `fixzeo-platform` is the old single repo,
kept for its docs and full history.
