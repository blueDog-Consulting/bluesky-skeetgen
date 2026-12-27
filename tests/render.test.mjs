import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadClass } from './helpers.mjs';

const PostGenerator = loadClass('post-generator.js', 'PostGenerator');
const PostFetcher = loadClass('post-fetcher.js', 'PostFetcher');
const generator = new PostGenerator();

const base = {
    postType: 'reply', displayName: 'Bot', handle: '@bot.test', content: 'a reply',
    reposts: 0, likes: 0, replies: 0, date: '2026-12-24', time: '10:39:00',
};
const parent = {
    displayName: 'Jer', handle: '@jer.test', content: 'the question',
    date: '2026-12-24', time: '10:38:00',
};

test('reply indicator shows the handle being replied to', () => {
    const html = generator.createPostHTML({ ...base, replyToHandle: '@jer.test' });
    assert.match(html, /Replying to @jer\.test/);
    assert.doesNotMatch(html, /original\.bsky\.social/);
});

test('reply indicator never invents a handle', () => {
    const html = generator.createPostHTML(base);
    assert.doesNotMatch(html, /original\.bsky\.social/);
});

test('parent post is rendered above the reply when supplied', () => {
    const html = generator.createPostHTML({ ...base, replyToHandle: '@jer.test', parent });
    assert.match(html, /the question[\s\S]*Replying to @jer\.test[\s\S]*a reply/);
});

test('post text from the network is escaped', () => {
    const evil = '<img src=x onerror=alert(1)>';
    const html = generator.createPostHTML({ ...base, content: evil, parent: { ...parent, content: evil } });
    assert.doesNotMatch(html, /<img src=x/);
});

test('repost names the original author', () => {
    const html = generator.createPostHTML({
        ...base, postType: 'repost', originalDisplayName: 'Other', originalHandle: '@other.test',
    });
    assert.match(html, /@other\.test/);
    assert.doesNotMatch(html, /original\.bsky\.social|Original Author/);
});

const apiPost = {
    author: 'Bot', handle: 'bot.test', text: 'a reply', timestamp: '2026-12-24T16:39:47Z', isReply: true,
    parent: { author: 'Jer', handle: 'jer.test', text: 'the question', timestamp: '2026-12-24T16:38:20Z', images: [] },
};

test('fetched reply maps the parent handle, and the parent post only on request', () => {
    const fetcher = Object.create(PostFetcher.prototype);
    const without = fetcher.toPostData(apiPost);
    assert.equal(without.replyToHandle, '@jer.test');
    assert.equal(without.parent, null);
    assert.equal(fetcher.toPostData(apiPost, { includeParent: true }).parent.content, 'the question');
});

test('fetched repost shows the reposter above the original author', () => {
    const fetcher = Object.create(PostFetcher.prototype);
    const data = fetcher.toPostData({
        ...apiPost, isReply: false, parent: null, isRepost: true,
        author: 'Other', handle: 'other.test', repostedBy: { author: 'Bot', handle: 'bot.test' },
    });
    assert.equal(data.handle, '@bot.test');
    assert.equal(data.originalHandle, '@other.test');
});
