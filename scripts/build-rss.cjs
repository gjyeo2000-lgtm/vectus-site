// 가이드 글로 rss.xml 을 만든다. 네이버 서치어드바이저는 RSS 에 글 본문 전체를 담으라고 안내한다.
// 글을 고치거나 더하면 `node scripts/build-rss.cjs` 를 다시 실행한다(tests/search_feed.cjs 가 낡은 파일을 잡는다).
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const SITE = 'https://vectuslab.com';
// 보험 글은 싣지 않는다.
const EXCLUDED = new Set(['check-my-insurance', 'driver-insurance-overlap-check']);
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8').replace(/\r\n/g, '\n');
const pick = (html, pattern, name) => {
  const match = html.match(pattern);
  if (!match) throw new Error(`rss: ${name} 을 찾지 못했습니다`);
  return match[1].trim();
};
const rssDate = (day) => new Date(`${day}T09:00:00+09:00`).toUTCString().replace('GMT', '+0000');

function body(html, slug) {
  const article = pick(html, /(<p><strong>한 줄 답:<\/strong>[\s\S]*?)<aside class="guide-cta"/, `${slug} 본문`);
  return article
    .replace(/<(figure|svg|script|style|button|form)\b[\s\S]*?<\/\1>/g, '')
    .replace(/(href|src)="\//g, `$1="${SITE}/`)
    .replace(/\n{2,}/g, '\n')
    .trim();
}

function buildRss() {
  const index = read('guide/index.html');
  const slugs = [...index.matchAll(/<h2><a href="\/guide\/([^/"]+)\/"/g)].map((m) => m[1]).filter((s) => !EXCLUDED.has(s));
  const items = slugs.map((slug) => {
    const html = read(`guide/${slug}/index.html`);
    return {
      slug,
      title: pick(html, /<title>([\s\S]*?)<\/title>/, `${slug} 제목`),
      published: pick(html, /"datePublished": ?"([\d-]+)"/, `${slug} 발행일`),
      body: body(html, slug),
    };
  }).sort((a, b) => b.published.localeCompare(a.published) || a.slug.localeCompare(b.slug));
  const xml = items.map((item) => `<item>
<title>${item.title}</title>
<link>${SITE}/guide/${item.slug}/</link>
<guid isPermaLink="true">${SITE}/guide/${item.slug}/</guid>
<pubDate>${rssDate(item.published)}</pubDate>
<description><![CDATA[${item.body}]]></description>
</item>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>${pick(index, /<title>([\s\S]*?)<\/title>/, '가이드 제목')}</title>
<link>${SITE}/guide/</link>
<atom:link href="${SITE}/rss.xml" rel="self" type="application/rss+xml"/>
<description>${pick(index, /<meta name="description" content="([^"]*)"/, '가이드 설명')}</description>
<language>ko</language>
${xml}
</channel>
</rss>
`;
}

module.exports = { buildRss, EXCLUDED };
if (require.main === module) {
  fs.writeFileSync(path.join(ROOT, 'rss.xml'), buildRss());
}
