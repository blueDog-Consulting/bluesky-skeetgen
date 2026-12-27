# AGENTS.md

Guidance for AI coding agents (and new contributors) working in this repository.

## What this is

Skeetgen (https://skeetgen.bluedog.dev) renders Bluesky posts, custom or real, as downloadable PNGs.
A vanilla JavaScript front end in `site/` is served by one Cloudflare Worker (`api-worker.js`) that also
provides the `/api/*` routes.

- No build step, no `package.json`, no runtime npm dependencies.
- Tailwind CSS and html2canvas are loaded from CDNs.

Read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) before changing code and [docs/API.md](docs/API.md)
before touching the Worker.

## Commands

```bash
npx wrangler dev          # run the Worker and site locally (needed for anything using /api/*)
node --test tests/*.test.mjs   # unit tests, Node 22+
npm install --no-save --no-package-lock playwright@1.63.0 @axe-core/playwright@4.14.1
node tests/a11y/scan.mjs      # WCAG 2.2 check, also run in CI
npx wrangler deploy       # deploy to production
```

## Deployment warning

`.github/workflows/deploy.yml` deploys on pushes to `main` **and on pull requests targeting `main`**.
Opening a pull request from a branch in this repository publishes that branch to production.

## Rules

- **Escape all post data.** Post text, names, handles and image URLs come from strangers and are
  inserted with `innerHTML`. Use `PostGenerator.escapeHtml`.
- **Proxy Bluesky CDN images.** `cdn.bsky.app` sends no CORS headers, so images must go through
  `/api/avatar` (`PostGenerator.proxyImageUrl`) or they cannot be exported.
- **Keep it accessible.** New controls need a label and keyboard access; add new UI states to
  `tests/a11y/scan.mjs`. Append messages to `#status-region` or `#alert-region`.
- **Check the export, not only the preview.** html2canvas does not render everything as the browser does.
  Export in both light and dark themes after any layout or CSS change.
- **Scripts are classic scripts, not modules.** They share state through `window.app`,
  `window.postGenerator`, `window.postFetcher`, `window.imageHandler` and `window.exportHandler`.
  Load order in `index.html` matters.
- Style post cards in `site/css/styles.css`, with both `.dark` and `#post-preview.light` variants where colors differ.
- Update `README.md` and `CHANGELOG.md` when behavior changes.

## Known issues

- The export background and `<html>` theme read the "Generate New" theme radio even in the
  existing-post workflow.
- Exported PNGs can have an uneven blank margin on the right and bottom.
- `serveStaticAssets` uses `env` without receiving it, so paths with no matching asset return 404
  instead of `index.html`.
- `resetCreateFromExistingForm` looks up `existing-handle` and `post-list`; the real ids are
  `social-handle` and `posts-list`.
- `site/test.html` is a manual page with its own copy of the renderer. It does not test the app's code.
