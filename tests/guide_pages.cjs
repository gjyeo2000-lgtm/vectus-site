const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.resolve(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const catalog = require('./guide_catalog.json');
const slugs = catalog.existing.concat(catalog.added);

// 글이 설명하는 화면으로 바로 보낸다. 여기 없는 글(포트폴리오·보험·이용 순서)은 서비스 첫 화면으로 보낸다.
// 로그인 없이 열리는 화면만 넣는다(2026-12-20 운영에서 확인).
const screens = {
  'ask-ai-about-stocks': '/reports/stock-judgment/combined',
  'price-rise-buy-check': '/reports/stock-judgment/combined',
  'vectus-stock-check-tools': '/reports/stock-judgment/combined',
  'split-buying-basics': '/reports/stock-judgment/long-term',
  'dividend-investing-basics': '/reports/stock-judgment/dividend-ranking',
  'vectus-dividend-screen': '/reports/stock-judgment/dividend-ranking',
  'choose-recommendation-service': '/recommendation',
  'insufficient-data-stocks': '/recommendation',
  'no-recommendation-in-falling-market': '/recommendation',
  'recommendation-evidence-check': '/recommendation',
  'etf-name-vs-holdings': '/issuer-comparison',
  'fund-fee-class-check': '/issuer-comparison',
  'etf-overlap-diversification': '/reports/us-etf',
  'fund-etf-price-basis': '/reports/us-etf',
  'us-etf-holdings-check': '/reports/us-etf',
  'market-regime-basics': '/reports/market-summary',
  'vectus-market-fragility-check': '/portfolio/fragility',
  'vectus-economic-calendar': '/reports/economic-calendar',
  'vectus-news-impact-briefing': '/reports/news-impact',
  'vectus-today-assets-market-flow': '/logged-home',
  'vectus-post-drop-sideways-screen': '/reports/post-drop-sideways',
  'vectus-post-drop-upturn-candidates': '/reports/post-drop-sideways',
  'dividend-record-ex-date': '/reports/stock-judgment/dividend-ranking',
  'fair-price-calculation': '/reports/stock-judgment/long-term',
  'foreign-net-buying': '/reports/stock-judgment/flow',
  'undervalued-stock-check': '/reports/stock-judgment/undervalued-candidates',
  'broker-report-reading': '/reports/stock-judgment/broker-report',
  'monthly-dividend-etf-downsides': '/recommend-input/monthly-income',
  'short-balance-reading': '/reports/stock-judgment/short',
  'trend-reversal-check': '/reports/trend-transition',
};

test('all 26 existing questions survive alongside the ten added articles', () => {
  assert.equal(catalog.existing.length, 26);
  assert.equal(new Set(slugs).size, 36);
  const index = read('guide/index.html');
  const escape = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#x27;');
  for (const [slug, question] of Object.entries(catalog.original_questions)) {
    assert.ok(index.includes(`<a href="/guide/${slug}/">${escape(question)}</a>`), slug);
  }
  for (const prefix of ['', 'en/']) {
    const dirs = fs.readdirSync(path.join(root, prefix, 'guide'), { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name);
    assert.deepEqual(dirs.sort(), [...slugs].sort(), prefix);
  }
  assert.ok(index.includes('/guide/vectus-post-drop-sideways-screen/'));
  assert.ok(index.includes('/guide/vectus-post-drop-upturn-candidates/'));
});

test('guide articles are indexable, have canonical, description and structured data', () => {
  for (const slug of slugs) {
    const html = read(`guide/${slug}/index.html`);
    assert.doesNotMatch(html, /noindex/, slug);
    assert.match(html, new RegExp(`<link rel="canonical" href="https://vectuslab\.com/guide/${slug}/">`), slug);
    assert.match(html, /<meta name="description" content="[^"]{40,}">/, slug);
    const ld = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    const data = JSON.parse(ld[1]);
    assert.deepEqual(data['@graph'].map((n) => n['@type']), ['Article', 'FAQPage'], slug);
    assert.equal(data['@graph'][0].mainEntityOfPage, `https://vectuslab.com/guide/${slug}/`, slug);
  }
});

test('guide articles keep the approved disclaimer and do not promise returns', () => {
  for (const slug of slugs) {
    const html = read(`guide/${slug}/index.html`);
    assert.match(html, /투자 판단과 책임은 본인에게 있습니다/, slug);
    assert.match(html, /수익을 약속하지 않습니다/, slug);
  }
});

test('guide index and sitemap list every article and asset links resolve', () => {
  const sitemap = read('sitemap.xml');
  const index = read('guide/index.html');
  assert.match(sitemap, /https:\/\/vectuslab\.com\/guide\/<\/loc>/);
  for (const slug of slugs) {
    assert.ok(sitemap.includes(`https://vectuslab.com/guide/${slug}/</loc>`), `sitemap ${slug}`);
    assert.ok(index.includes(`href="/guide/${slug}/"`), `index ${slug}`);
  }
  const files = [['guide/index.html', 'guide'], ...slugs.map((s) => [`guide/${s}/index.html`, `guide/${s}`])];
  for (const [file, dir] of files) {
    for (const m of read(file).matchAll(/href="(\.\.[^"]+\.(?:css|png))"/g)) {
      assert.ok(fs.existsSync(path.join(root, dir, m[1])), `${file} -> ${m[1]}`);
    }
  }
});

test('guide link is in the Korean menus and articles end with a service button and a figure', () => {
  for (const p of ['index.html', 'stock/index.html', 'fund-etf/index.html', 'insurance/index.html', 'privacy/index.html', 'terms/index.html', 'guide/index.html']) {
    assert.match(read(p), /href="\/guide\/"/, p);
  }
  for (const slug of slugs) {
    const html = read(`guide/${slug}/index.html`);
    assert.match(html, /<figure class="guide-figure">[\s\S]*<svg[^>]*role="img"/, slug);
    const route = screens[slug] || '/';
    assert.ok(html.includes(`<a class="guide-cta-button" href="https://vectuslab.ai${route}?entry=guide" target="_blank" rel="noopener noreferrer">`), slug);
    assert.match(html, /수익을 약속하지 않습니다/, slug);
  }
});

test('guide list shows every article as a card with its one-line answer', () => {
  const cards = read('guide/index.html').split('<li class="guide-card">').slice(1).map((c) => c.split('</li>')[0]);
  assert.equal(cards.length, slugs.length);
  for (const slug of slugs) {
    const card = cards.find((c) => c.includes(`href="/guide/${slug}/"`));
    assert.ok(card, slug);
    assert.ok(card.includes('<strong>한 줄 답</strong>'), slug);
    assert.ok(card.includes('글 읽기 →'), slug);
  }
});

test('guide index and every article load the shared anonymous visit beacon', () => {
  for (const route of ['guide'].concat(slugs.map((slug) => 'guide/' + slug))) {
    const html = fs.readFileSync(path.join(root, route, 'index.html'), 'utf8');
    assert.match(html, /<script defer src="\/site-visits\.js"><\/script>/, route);
  }
});

test('every service link in guide pages carries the guide entry marker, never the website marker', () => {
  let found = 0;
  for (const slug of slugs) {
    const html = fs.readFileSync(path.join(root, 'guide', slug, 'index.html'), 'utf8');
    for (const match of html.matchAll(/<a\b[^>]*\bhref="(https:\/\/vectuslab\.ai[^"]*)"/g)) {
      found += 1;
      assert.match(match[1], /[?&]entry=guide$/, slug + ': ' + match[1]);
    }
  }
  assert.ok(found >= slugs.length * 2, 'guide service links ' + found);
});

test('feature guides keep visible answers and FAQ aligned with interactive examples', () => {
  for (const slug of ['vectus-today-assets-market-flow', 'vectus-post-drop-upturn-candidates']) {
    const html = read(`guide/${slug}/index.html`);
    const data = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    const visible = html.match(/<p><strong>한 줄 답:<\/strong> (.*?)<\/p>/)[1];
    assert.equal(data['@graph'][1].mainEntity[0].acceptedAnswer.text, visible, slug);
    assert.equal(data['@graph'][0].description, visible, slug);
    assert.match(html, /data-gm="compare"/);
    assert.match(html, /예시[（(]가상[）)]/);
    assert.match(html, /src="\/guide-widgets\.js"/);
    assert.match(html, /2026-12-02/);
    for (const node of html.matchAll(/<li data-label="[^"]+" data-values="([^"]+)" data-categories="([^"]+)">/g)) {
      const values = node[1].split(',').map(Number);
      assert.ok(values.length > 1 && values.every(v => Number.isFinite(v) && v >= 0 && v <= 100), slug);
      if (html.includes('data-chart="bar"')) {
        assert.equal(values.length, node[2].split(',').length);
        assert.equal(values.reduce((a,b) => a+b,0), 100);
      }
    }
  }
  const recovery = read('guide/vectus-post-drop-upturn-candidates/index.html');
  for (const label of ['횡보·약세 관찰', '단기 회복 조짐', '상승 추세 유지', '상승전환 신호', '상승으로 조건 이탈', '고점 회복 완료']) assert.ok(recovery.includes(label), label);
  assert.doesNotMatch(recovery, /고개 들기 전|재편입 후보|뒤 단계로 갈수록/);
});

test('service buttons open the screen the article explains, in Korean and English', () => {
  for (const prefix of ['', 'en/']) {
    for (const slug of slugs) {
      const html = read(`${prefix}guide/${slug}/index.html`);
      const buttons = [...html.matchAll(/<a\b[^>]*href="https:\/\/vectuslab\.ai([^"?]*)\?entry=guide" target="_blank"/g)].map((m) => m[1]);
      assert.ok(buttons.length >= 1, prefix + slug);
      for (const route of buttons) assert.equal(route, screens[slug] || '/', prefix + slug);
    }
  }
});

test('guides call the screens by the names in the service menu', () => {
  // 2026-12-20 PO 승인: 고객이 메뉴에서 찾을 수 있게 옛 화면 이름을 쓰지 않는다.
  for (const file of ['index.html', 'llms.txt', 'guide/index.html', ...slugs.map((s) => `guide/${s}/index.html`)]) {
    for (const old of ['배당투자 종목', '급락 후 횡보 종목', '적정가·매수 타이밍', '지금 사도 되는 주식종목인지', '국내ETF·EMP종합분석', '미국ETF종합분석', '배당 안정성 높은 종목', '주식시장쏠림위험점검분석', '오늘 시장 움직임 전망점검', '추천이력관리', '주요뉴스분석', '착시검증', '수급 흐름과 체력', '증권사 리포트 요약', '투자조건 종합판단', '「주주 구성·지분율 변동」', '오늘 시장은 어떻게 움직이고 있나요']) {
      assert.ok(!read(file).includes(old), file + ': ' + old);
    }
  }
});
