import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../api-worker.js';

const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });

const author = (handle, displayName) => ({ handle, displayName, avatar: `https://cdn.bsky.app/${handle}.jpg` });
const view = (handle, name, text, record = {}) => ({
    uri: `at://${handle}/app.bsky.feed.post/abc`,
    author: author(handle, name),
    record: { text, createdAt: '2026-12-24T16:38:20.458Z', ...record },
    indexedAt: '2026-12-24T16:38:21.041Z',
    likeCount: 1,
});

async function get(path, apiBody) {
    globalThis.fetch = async () => new Response(JSON.stringify(apiBody));
    const response = await worker.fetch(new Request(`https://x.test${path}`), {}, {});
    return response.json();
}

const postPath = `/api/post?url=${encodeURIComponent('https://bsky.app/profile/bot.test/post/abc')}`;
const reply = view('bot.test', 'Bot', 'a reply', { reply: {} });

test('direct post lookup returns the post being replied to', async () => {
    const data = await get(postPath, {
        thread: { post: reply, parent: { post: view('jer.test', 'Jer', 'the question') } },
    });
    assert.equal(data.parent.handle, 'jer.test');
    assert.equal(data.parent.author, 'Jer');
    assert.equal(data.parent.text, 'the question');
});

test('a deleted parent is reported as unavailable', async () => {
    const data = await get(postPath, {
        thread: { post: reply, parent: { $type: 'app.bsky.feed.defs#notFoundPost', notFound: true } },
    });
    assert.equal(data.isReply, true);
    assert.equal(data.parent, null);
});

test('a non-reply has no parent', async () => {
    const data = await get(postPath, { thread: { post: view('bot.test', 'Bot', 'hi') } });
    assert.equal(data.parent, null);
});

test('feed replies carry the parent handle and reposts carry the reposter', async () => {
    const data = await get('/api/posts?handle=bot.test', {
        feed: [
            { post: reply, reply: { parent: view('jer.test', 'Jer', 'q') } },
            {
                post: view('other.test', 'Other', 'original'),
                reason: { $type: 'app.bsky.feed.defs#reasonRepost', by: author('bot.test', 'Bot') },
            },
        ],
    });
    assert.equal(data.posts[0].parent.handle, 'jer.test');
    assert.equal(data.posts[1].repostedBy.handle, 'bot.test');
});
