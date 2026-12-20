const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { buildRss, EXCLUDED } = require('../scripts/build-rss.cjs');

const root = path.resolve(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8').replace(/\r\n/g, '\n');
const catalog = require('./guide_catalog.json');
const slugs = catalog.existing.concat(catalog.added);
const linked = slugs.filter((slug) => !EXCLUDED.has(slug));

test('rss.xml is rebuilt whenever a guide changes', () => {
  assert.equal(read('rss.xml'), buildRss(), 'node scripts/build-rss.cjs 를 다시 실행하십시오');
});

test('the feed carries the full text of every listed guide', () => {
  const feed = read('rss.xml');
  for (const slug of linked) assert.ok(feed.includes(`<link>https://vectuslab.com/guide/${slug}/</link>`), slug);
  for (const slug of EXCLUDED) assert.ok(!feed.includes(`<guid isPermaLink="true">https://vectuslab.com/guide/${slug}/`), slug);
  const bodies = [...feed.matchAll(/<description><!\[CDATA\[([\s\S]*?)\]\]>/g)].map((m) => m[1]);
  assert.equal(bodies.length, linked.length);
  for (const body of bodies) assert.ok(body.length > 900 && !/href="\/|<svg|<script/.test(body), body.slice(0, 60));
  for (const page of ['index.html', 'guide/index.html', ...linked.map((slug) => `guide/${slug}/index.html`)]) {
    assert.match(read(page), /<link rel="alternate" type="application\/rss\+xml"[^>]*href="https:\/\/vectuslab\.com\/rss\.xml">/, page);
  }
});

test('every guide leads to three other guides by their own titles, in both languages', () => {
  for (const prefix of ['', 'en/']) {
    const index = read(`${prefix}guide/index.html`);
    const incoming = new Map(linked.map((slug) => [slug, 0]));
    for (const slug of linked) {
      const block = read(`${prefix}guide/${slug}/index.html`).match(/<nav class="guide-related"[\s\S]*?<\/nav>/)?.[0];
      assert.ok(block, `${prefix}${slug}`);
      const items = [...block.matchAll(/<li>(<a href="\/(?:en\/)?guide\/([^/"]+)\/">[^<]*<\/a>)<\/li>/g)];
      assert.equal(items.length, 3, slug);
      for (const [, anchor, target] of items) {
        assert.notEqual(target, slug);
        assert.ok(index.includes(`<h2>${anchor}</h2>`), `${slug}: ${anchor}`);
        incoming.set(target, incoming.get(target) + 1);
      }
    }
    for (const [slug, count] of incoming) assert.ok(count > 0, `${prefix}${slug} 로 오는 글이 없습니다`);
  }
});

test('feature cards open the matching service screen in both languages', () => {
  const targets = (file) => [...read(file).matchAll(/<h3><a href="(https:\/\/vectuslab\.ai\/[^"]+)"/g)].map((m) => m[1]);
  assert.equal(targets('index.html').length, 7);
  assert.deepEqual(targets('index.html'), targets('en/index.html'));
});

test('seven guides keep the approved search titles that match what people type', () => {
  const words = {
    'etf-overlap-diversification': 'ETF 중복',
    'us-etf-holdings-check': '미국 ETF 구성종목 찾는 법',
    'split-buying-basics': '분할매수 뜻과 방법',
    'fund-fee-class-check': '펀드 수수료',
    'vectus-economic-calendar': '경제지표 발표 일정',
    'dividend-investing-basics': '배당주',
    'ask-ai-about-stocks': 'AI 주식 추천',
  };
  for (const [slug, word] of Object.entries(words)) {
    assert.ok(read(`guide/${slug}/index.html`).includes(`<title>${word}`), slug);
  }
});

test('stock and fund pages link to six guides by their own titles, in both languages', () => {
  for (const prefix of ['', 'en/']) {
    const index = read(`${prefix}guide/index.html`);
    for (const page of ['stock', 'fund-etf']) {
      const block = read(`${prefix}${page}/index.html`).match(/<nav class="guide-links"[\s\S]*?<\/nav>/)[0];
      const items = [...block.matchAll(/<li>(<a [^>]*>[^<]*<\/a>)<\/li>/g)].map((m) => m[1]);
      assert.equal(new Set(items).size, 6);
      for (const item of items) assert.ok(index.includes(`<h2>${item}</h2>`), item);
    }
  }
});

test('Korean guide titles end with the Korean brand name', () => {
  for (const slug of slugs) assert.match(read(`guide/${slug}/index.html`), / \| 벡투스<\/title>/, slug);
});
