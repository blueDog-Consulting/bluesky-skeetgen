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

async function proxy(target, upstream) {
    const calls = [];
    globalThis.fetch = async (url, init) => {
        calls.push({ url: String(url), init });
        return upstream?.() ?? new Response('img', { headers: { 'Content-Type': 'image/webp' } });
    };
    const response = await worker.fetch(new Request(`https://x.test/api/avatar?url=${encodeURIComponent(target)}`), {}, {});
    return { status: response.status, calls };
}

test('image proxy serves the Bluesky CDN', async () => {
    const { status, calls } = await proxy('https://cdn.bsky.app/img/avatar/plain/a/b');
    assert.equal(status, 200);
    assert.equal(calls.length, 1);
});

test('image proxy refuses anything else without fetching it', async () => {
    for (const target of [
        'https://example.com/a.png',
        'http://cdn.bsky.app/img/a',
        'https://cdn.bsky.app.example.com/a',
        'https://example.com/?u=cdn.bsky.app',
        'https://cdn.bsky.app@example.com/a',
        'https://cdn.bsky.app:8443/a',
        'not a url',
    ]) {
        const { status, calls } = await proxy(target);
        assert.equal(status, 403, target);
        assert.equal(calls.length, 0, target);
    }
});

test('image proxy does not follow redirects', async () => {
    const { status, calls } = await proxy('https://cdn.bsky.app/img/a', () =>
        new Response(null, { status: 302, headers: { Location: 'https://example.com/' } }));
    assert.equal(calls[0].init?.redirect, 'manual');
    assert.equal(status, 500);
});
