# Worker API

All routes are `GET`, return JSON unless noted, and send `Access-Control-Allow-Origin: *`.
Bluesky data comes from `https://api.bsky.app` without authentication.

| Route | Parameters | Returns |
|-------|-----------|---------|
| `/api/posts` | `handle` | `{ posts, count }`: up to 20 items from the author's feed |
| `/api/post` | `url` (`https://bsky.app/profile/<handle>/post/<id>`) | One post |
| `/api/avatar` | `url` (`https://cdn.bsky.app/...` only, otherwise 403) | The image bytes; used for avatars and post images |
| `/api/ga-config` | | `{ enabled, id }` from `GOOGLE_ANALYTICS_ID` |
| `/api/health` | | `{ status, timestamp }` |

## Post object

```json
{
  "id": "at://did:plc:.../app.bsky.feed.post/...",
  "author": "Display Name",
  "handle": "name.bsky.social",
  "avatar": "https://cdn.bsky.app/...",
  "text": "...",
  "timestamp": "2026-12-24T16:39:48.149Z",
  "likes": 1,
  "reposts": 0,
  "replies": 1,
  "images": [],
  "isReply": true,
  "isRepost": false,
  "parent": { "author": "...", "handle": "...", "text": "..." }
}
```

`parent` is a post object without `parent`, or `null` for non-replies and for deleted or blocked parents.
Items from `/api/posts` also have `repostedBy` (`author`, `handle`, `avatar`) or `null`.

## Errors

Missing parameters return 400 with `{ "error": "..." }`. Failures from Bluesky, including an unknown
post, return **200** with an `error` field, so clients must check it.
