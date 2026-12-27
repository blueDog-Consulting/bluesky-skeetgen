# Architecture

## Layout

| Path | Role |
|------|------|
| `api-worker.js` | Cloudflare Worker: `/api/*` routes and static asset fallback |
| `wrangler.toml` | Worker config; serves `site/` as static assets |
| `site/index.html` | The single page, both workflows |
| `site/js/app.js` | Workflow switching, form state, theme selection |
| `site/js/post-generator.js` | Turns post data into card HTML |
| `site/js/post-fetcher.js` | Calls the API, lists posts, maps API posts to post data |
| `site/js/image-handler.js` | Avatar and post image uploads |
| `site/js/export-handler.js` | PNG export with html2canvas |
| `site/css/styles.css` | Post card styling |
| `tests/` | `node:test` unit tests |

## Data flow

**Generate New:** form inputs → `app.getFormData()` → `postGenerator.generatePreview()`.

**Existing post:** URL or handle → Worker → `postFetcher.toPostData()` →
`postGenerator.generatePreview(data)`. The result is kept in `postFetcher.currentPostData`
so a theme change can re-render it.

**Export:** html2canvas captures `#post-preview`.

## Post data

The object `PostGenerator` renders:

| Field | Notes |
|-------|-------|
| `postType` | `post`, `reply` or `repost` |
| `displayName`, `handle`, `avatar` | Account on top of the card. For a repost, the reposter |
| `content`, `postImage` | Text and first image |
| `reposts`, `likes`, `replies` | Numbers |
| `date`, `time` | Local `YYYY-MM-DD` and `HH:MM[:SS]` |
| `replyToHandle` | Handle being replied to; empty renders "Replying to a post" |
| `parent` | Optional post shown above a reply: `displayName`, `handle`, `avatar`, `content`, `postImage`, `date`, `time` |
| `originalDisplayName`, `originalHandle`, `originalAvatar` | Original author of a repost |

## Parent posts

The "Include the post being replied to" checkbox appears only when a reply is loaded from a direct URL.
It is checked by default and disabled when the parent is deleted or blocked. One level of parent is shown.
