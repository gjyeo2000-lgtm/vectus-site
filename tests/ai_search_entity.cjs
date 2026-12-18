const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const schemas = (html) => [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));

test('homepages describe one organization with official channels and the service app', () => {
  for (const rel of ['index.html', 'en/index.html']) {
    const html = read(rel);
    const [site, app] = schemas(html);
    const description = html.match(/<meta name="description" content="([^"]*)"/)[1].replace(/&amp;/g, '&');
    assert.equal(site['@type'], 'WebSite', rel);
    const org = site.publisher;
    assert.equal(org['@id'], 'https://vectuslab.com/#organization', rel);
    assert.equal(org.legalName, '㈜벡투스', rel);
    assert.equal(org.description, description, `${rel}: 조직 설명은 화면 설명문과 같아야 한다`);
    for (const url of ['https://www.youtube.com/@vectuslab', 'https://www.instagram.com/vectuslabai/', 'https://blog.naver.com/vectuslab']) {
      assert.ok(org.sameAs.includes(url), `${rel}: ${url}`);
    }
    assert.equal(app['@type'], 'WebApplication', rel);
    assert.equal(app.url, 'https://vectuslab.ai/', rel);
    assert.equal(app.provider['@id'], org['@id'], rel);
    assert.equal(app.description, description, rel);
  }
});

test('robots allows AI search crawlers and keeps the sitemap', () => {
  const robots = read('robots.txt');
  for (const bot of ['OAI-SearchBot', 'GPTBot', 'Google-Extended', 'Bingbot']) {
    assert.match(robots, new RegExp(`User-agent: ${bot}\\r?\\nAllow: /`), bot);
  }
  assert.doesNotMatch(robots, /Disallow: \/\s*$/m);
  assert.match(robots, /Sitemap: https:\/\/vectuslab\.com\/sitemap\.xml/);
});

test('llms.txt summarizes the service with the homepage description and only live links', () => {
  const llms = read('llms.txt');
  const description = read('index.html').match(/<meta name="description" content="([^"]*)"/)[1];
  assert.match(llms, /^# 벡투스\(Vectus\)/);
  assert.ok(llms.includes(`> ${description}`));
  for (const [, url] of llms.matchAll(/\]\((https:\/\/vectuslab\.com\/[^)]*)\)/g)) {
    const rel = url.replace('https://vectuslab.com/', '');
    if (rel.endsWith('.xml')) continue;
    assert.ok(fs.existsSync(path.join(root, rel, 'index.html')), url);
  }
  assert.doesNotMatch(llms, /vectuslabs\.com\//);
});

test('every page with Open Graph tags names the site so AI answers cite 벡투스, not a bare domain', () => {
  const pages = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
      if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;
      const rel = dir ? `${dir}/${entry.name}` : entry.name;
      if (entry.isDirectory()) walk(rel);
      else if (entry.name === 'index.html') pages.push(rel);
    }
  };
  walk('');
  let checked = 0;
  for (const rel of pages) {
    const html = read(rel);
    if (!html.includes('property="og:type"')) continue;
    checked += 1;
    assert.match(html, /<meta property="og:site_name" content="(벡투스|Vectus \| 벡투스|Vectus)"\s*\/?>/, rel);
  }
  assert.ok(checked >= 60, `checked ${checked} pages`);
});
