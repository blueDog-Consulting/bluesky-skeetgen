// Accessibility check: axe-core (WCAG 2.2 A and AA rules) plus a few checks axe cannot make.
// Run: npm install --no-save --no-package-lock playwright@1.63.0 @axe-core/playwright@4.14.1 && node tests/a11y/scan.mjs
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';

const site = fileURLToPath(new URL('../../site', import.meta.url));
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg' };
const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

const post = {
    author: 'Ada Example', handle: 'ada.bsky.social', avatar: '', id: 'at://example/1',
    text: 'A post with a link https://example.com', timestamp: '2026-01-15T12:00:00Z',
    likes: 4, reposts: 2, replies: 1, images: [], isReply: true,
    parent: { author: 'Bo Example', handle: 'bo.bsky.social', avatar: '', text: 'Parent', timestamp: '2026-01-15T11:00:00Z', images: [] },
};
const api = {
    '/api/ga-config': { enabled: false },
    '/api/posts': { posts: [post, { ...post, isReply: false, isRepost: true, repostedBy: post.parent }] },
    '/api/post': post,
};

const server = createServer(async (req, res) => {
    const { pathname } = new URL(req.url, 'http://localhost');
    if (api[pathname]) {
        res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(api[pathname]));
        return;
    }
    try {
        const file = join(site, normalize(pathname === '/' ? '/index.html' : pathname));
        const body = await readFile(file);
        res.writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream' }).end(body);
    } catch {
        res.writeHead(404).end();
    }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const base = `http://127.0.0.1:${server.address().port}`;

const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: '127.0.0.1' } : undefined;
const browser = await chromium.launch({ proxy });
const failures = [];

async function open(colorScheme, viewport = { width: 1280, height: 900 }) {
    const context = await browser.newContext({ colorScheme, viewport });
    const page = await context.newPage();
    page.on('dialog', dialog => dialog.accept());
    await page.goto(base, { waitUntil: 'load' });
    // Without Tailwind the layout and colors are wrong, so a pass would mean nothing
    await page.waitForFunction(() => window.tailwind && window.postFetcher);
    return page;
}

async function scan(page, state) {
    await page.waitForTimeout(700); // let color transitions and the 500ms workflow switch finish
    const { violations } = await new AxeBuilder({ page }).withTags(tags).analyze();
    for (const v of violations) {
        for (const node of v.nodes) failures.push(`[${state}] ${v.id}: ${node.target.join(' ')} - ${v.help}`);
    }
}

async function check(ok, state, message) {
    if (!ok) failures.push(`[${state}] ${message}`);
}

for (const scheme of ['light', 'dark']) {
    const page = await open(scheme);
    await scan(page, `${scheme}: start`);

    await page.click('#generate-new-btn');
    await page.click('#add-image-btn');
    await scan(page, `${scheme}: generate new`);
    for (const type of ['reply', 'repost']) {
        await page.check(`input[name="post-type"][value="${type}"]`);
        await page.fill('#original-handle', 'bo.bsky.social');
        await scan(page, `${scheme}: ${type}`);
    }
    await page.check('input[name="export-theme"][value="dark"]');
    await scan(page, `${scheme}: dark preview`);
    await page.fill('#post-content', 'x'.repeat(290));
    await scan(page, `${scheme}: near character limit`);
    await page.fill('#post-content', 'x'.repeat(301));
    await scan(page, `${scheme}: over character limit`);
    await page.click('#randomize-metrics');
    await scan(page, `${scheme}: success message`);
    await check(await page.locator('[role="status"]', { hasText: 'randomized' }).count() === 1,
        `${scheme}: success message`, 'message is not announced (WCAG 4.1.3)');

    await page.click('#switch-to-create-existing');
    await page.click('#fetch-posts-btn');
    await scan(page, `${scheme}: error message`);
    await check(await page.locator('[role="alert"]').count() > 0,
        `${scheme}: error message`, 'error is not announced (WCAG 4.1.3)');
    await page.fill('#social-handle', 'ada.bsky.social');
    await page.click('#fetch-posts-btn');
    await page.locator('#posts-list > *').first().waitFor();
    await scan(page, `${scheme}: post list`);

    const first = page.locator('#posts-list button').first();
    await check(await first.count() === 1, `${scheme}: post list`, 'posts cannot be chosen by keyboard (WCAG 2.1.1)');
    if (await first.count()) {
        await first.press('Enter');
        await scan(page, `${scheme}: selected post`);
    }
    await page.fill('#post-url', 'https://bsky.app/profile/ada.bsky.social/post/1');
    await page.locator('#include-parent-option').waitFor();
    await scan(page, `${scheme}: post from URL`);
    await page.context().close();
}

// Reflow: no sideways scrolling at 320 CSS pixels (WCAG 1.4.10)
const narrow = await open('light', { width: 320, height: 640 });
for (const [state, action] of [['start', null], ['generate new', '#generate-new-btn'], ['existing post', '#switch-to-create-existing']]) {
    if (action) await narrow.click(action);
    await narrow.waitForTimeout(600);
    const width = await narrow.evaluate(() => document.documentElement.scrollWidth);
    await check(width <= 320, `320px: ${state}`, `page scrolls sideways, ${width}px wide (WCAG 1.4.10)`);
    await scan(narrow, `320px: ${state}`);
}

await browser.close();
server.close();

if (failures.length) {
    console.error(failures.join('\n'));
    console.error(`\n${failures.length} accessibility failure(s)`);
    process.exitCode = 1;
} else {
    console.log('No accessibility failures');
}
