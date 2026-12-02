const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const slugs = ['vectus-today-assets-market-flow', 'vectus-post-drop-sideways-screen'];

test('English guides mirror the Korean structure, example values and service routes', () => {
  for (const slug of slugs) {
    const ko = read(`guide/${slug}/index.html`);
    const en = read(`en/guide/${slug}/index.html`);
    assert.match(en, /<html lang="en">/);
    assert.match(en, /<meta name="description" content="[^"]{40,}">/);
    const schema = JSON.parse(en.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    assert.deepEqual(schema['@graph'].map(n => n['@type']), ['Article', 'FAQPage']);
    const article = schema['@graph'][0];
    assert.equal(article.inLanguage, 'en');
    assert.equal(article.mainEntityOfPage, `https://vectuslab.com/en/guide/${slug}/`);
    const answer = en.match(/<p><strong>Short answer:<\/strong> (.*?)<\/p>/)[1];
    assert.equal(schema['@graph'][1].mainEntity[0].acceptedAnswer.text, answer);
    assert.equal(article.description, answer);
    assert.equal((en.match(/<h2>/g) || []).length, (ko.match(/<h2>/g) || []).length);
    assert.deepEqual([...en.matchAll(/data-values="([^"]+)"/g)].map(m => m[1]), [...ko.matchAll(/data-values="([^"]+)"/g)].map(m => m[1]));
    assert.deepEqual([...en.matchAll(/href="(https:\/\/vectuslab\.ai[^"]*)"/g)].map(m => m[1]), [...ko.matchAll(/href="(https:\/\/vectuslab\.ai[^"]*)"/g)].map(m => m[1]));
    assert.match(en, /Fictional example/);
    assert.match(en, /data-gm="compare"/);
    assert.match(en, /<svg[^>]*role="img"/);
    assert.match(en, /src="\/site-visits\.js"/);
    assert.doesNotMatch(en, /noindex/);
    // Only the deliberate Korean language-switch label may remain in Korean.
    assert.doesNotMatch(en.replaceAll('한국어', ''), /[가-힣]/);
  }
});

test('English guides are discoverable with reciprocal language links, index and sitemap', () => {
  assert.equal((read('en/index.html').match(/href="\/en\/guide\/"/g) || []).length, 2);
  assert.equal((read('en/guide/index.html').match(/<li class="guide-card">/g) || []).length, 2);
  for (const route of ['guide/', ...slugs.map(s => `guide/${s}/`)]) {
    for (const prefix of ['', 'en/']) {
      const html = read(`${prefix}${route}index.html`);
      assert.ok(html.includes(`rel="canonical" href="https://vectuslab.com/${prefix}${route}"`));
      for (const [lang, dest] of [['ko', ''], ['en', 'en/'], ['x-default', '']]) {
        assert.ok(html.includes(`hreflang="${lang}" href="https://vectuslab.com/${dest}${route}"`));
      }
      assert.ok(read('sitemap.xml').includes(`<loc>https://vectuslab.com/${prefix}${route}</loc>`));
      for (const m of html.matchAll(/(?:href|src)="(\/(?!\/)[^"?#]*)/g)) {
        const file = m[1].endsWith('/') ? `${m[1]}index.html` : m[1];
        assert.ok(fs.existsSync(path.join(root, file)), `${prefix}${route}: ${file}`);
      }
    }
  }
  for (const slug of slugs) assert.ok(read('en/guide/index.html').includes(`href="/en/guide/${slug}/"`));
});

test('English guide visits and deep-link clicks keep their actual English page path', () => {
  for (const slug of slugs) {
    const calls = [], listeners = {};
    const context = {
      location: { hostname: 'vectuslab.com', pathname: `/en/guide/${slug}/`, href: `https://vectuslab.com/en/guide/${slug}/` },
      crypto: { randomUUID: () => 'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa' },
      document: { addEventListener: (name, fn) => { listeners[name] = fn; } },
      URL,
      fetch: (...args) => { calls.push(args); return Promise.resolve(); },
    };
    context.globalThis = context;
    vm.runInNewContext(read('site-visits.js'), context);
    assert.equal(calls.length, 2);
    assert.equal(JSON.parse(calls[0][1].body).path, `/en/guide/${slug}/`);
    const html = read(`en/guide/${slug}/index.html`);
    const href = html.match(/class="guide-cta-button" href="([^"]+)"/)[1];
    listeners.click({ type: 'click', button: 0, target: { closest: () => ({ href }) } });
    assert.equal(calls.length, 4);
    const click = JSON.parse(calls[2][1].body);
    assert.equal(click.path, `/en/guide/${slug}/`);
    assert.equal(click.kind, 'cta');
  }
});
