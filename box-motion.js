/* 멈춰 있던 상자에 움직임을 넣는다(2026-12-21).
   글자와 배치는 바꾸지 않는다. 화면에 보이는 동안에만 움직이고, 기기에서 「동작 줄이기」를 켠 방문자에게는 움직이지 않는다. */
(function () {
  if (!('IntersectionObserver' in window) || !Element.prototype.animate) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var SVG = 'http://www.w3.org/2000/svg';
  var GOLD = '#c3a06a', VIOLET = '#a494c8', RED = '#c98078', LIGHT = '#f1dfb9';
  var all = function (selector, root) { return Array.prototype.slice.call((root || document).querySelectorAll(selector)); };
  var plays = new Map();

  function keep(watch, animation) {
    animation.pause();
    if (!plays.has(watch)) plays.set(watch, []);
    plays.get(watch).push(animation);
    return animation;
  }
  var observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      (plays.get(entry.target) || []).forEach(function (a) { entry.isIntersecting ? a.play() : a.pause(); });
      var svg = entry.target.ownerSVGElement ? null : entry.target.tagName === 'svg' ? entry.target : entry.target.querySelector('svg');
      if (svg && svg.dataset.boxMotion) entry.isIntersecting ? svg.unpauseAnimations() : svg.pauseAnimations();
    });
  }, { rootMargin: '60px 0px' });

  /* 한 줄의 상자가 왼쪽부터 차례로 켜진다 */
  function relay(selector, color, options) {
    options = options || {};
    var groups = new Map();
    all(selector).forEach(function (el) {
      if (el.getAnimations().length) return; /* 이미 움직이는 상자는 그대로 둔다 */
      var list = groups.get(el.parentNode) || [];
      list.push(el);
      groups.set(el.parentNode, list);
    });
    groups.forEach(function (list) {
      var count = Math.max(Math.min(list.length, options.max || 5), 3);
      var slot = options.slot || 1300;
      list.forEach(function (el, index) {
        var base = getComputedStyle(el), tone = typeof color === 'function' ? color(el) : color;
        var on = { translate: options.flat ? '0 0' : '0 -5px', boxShadow: '0 12px 28px ' + tone + '33, inset 0 0 22px ' + tone + '1f' };
        var off = { translate: '0 0', boxShadow: base.boxShadow === 'none' ? '0 0 0 transparent' : base.boxShadow };
        ['Top', 'Right', 'Bottom', 'Left'].forEach(function (side) {
          if (parseFloat(base['border' + side + 'Width']) > 0) {
            on['border' + side + 'Color'] = tone;
            off['border' + side + 'Color'] = base['border' + side + 'Color'];
          }
        });
        var at = function (frame, offset) { return Object.assign({ offset: offset, easing: 'ease-in-out' }, frame); };
        keep(el, el.animate([at(off, 0), at(on, .35 / count), at(on, .95 / count), at(off, 1.35 / count), at(off, 1)],
          { duration: slot * count, delay: slot * (index % count), iterations: Infinity }));
      });
    });
  }

  /* 글자 색이 잠깐 밝아진다 */
  function shine(selector, color, slot, max) {
    var groups = new Map();
    all(selector).forEach(function (el) {
      var key = el.closest('.trust-model-list,.follow-list,.checklist,.axis,.card-body,.timeline-scene,.data-row,.radar-legend') || el.parentNode;
      groups.set(key, (groups.get(key) || []).concat(el));
    });
    groups.forEach(function (list) {
      var count = Math.max(Math.min(list.length, max || 5), 3);
      list.forEach(function (el, index) {
        var base = getComputedStyle(el).color;
        keep(el, el.animate([
          { offset: 0, color: base, textShadow: '0 0 0 transparent' },
          { offset: .3 / count, color: color, textShadow: '0 0 12px ' + color + '88' },
          { offset: .9 / count, color: color, textShadow: '0 0 12px ' + color + '88' },
          { offset: 1.3 / count, color: base, textShadow: '0 0 0 transparent' },
          { offset: 1, color: base, textShadow: '0 0 0 transparent' }
        ], { duration: slot * count, delay: slot * (index % count), iterations: Infinity }));
      });
    });
  }

  function svgNode(name, attributes, parent) {
    var node = document.createElementNS(SVG, name);
    Object.keys(attributes).forEach(function (key) { node.setAttribute(key, attributes[key]); });
    if (parent) parent.appendChild(node);
    return node;
  }
  /* 선을 따라 점이 흐른다 */
  function runner(svg, path, color, seconds, begin, radius) {
    var dot = svgNode('circle', { r: radius || 4.5, 'aria-hidden': 'true' });
    dot.style.cssText = 'fill:' + color + ';stroke:none;filter:drop-shadow(0 0 5px ' + color + ')';
    svgNode('animateMotion', { dur: seconds + 's', begin: begin + 's', repeatCount: 'indefinite', path: path, calcMode: 'linear' }, dot);
    svgNode('animate', { attributeName: 'opacity', values: '0;1;1;0', keyTimes: '0;.08;.92;1', dur: seconds + 's', begin: begin + 's', repeatCount: 'indefinite' }, dot);
    dot.setAttribute('opacity', '0');
    var layer = svg.querySelector('g.box-motion-dots') || svgNode('g', { 'class': 'box-motion-dots' }, svg);
    layer.appendChild(dot);
    svg.dataset.boxMotion = '1';
    plays.has(svg) || plays.set(svg, []);
  }
  function pulse(svg, node, color, duration, delay) {
    var base = getComputedStyle(node);
    keep(svg, node.animate([
      { offset: 0, stroke: base.stroke, strokeWidth: base.strokeWidth, filter: 'drop-shadow(0 0 0 transparent)' },
      { offset: .12, stroke: color, strokeWidth: '4px', filter: 'drop-shadow(0 0 9px ' + color + ')' },
      { offset: .34, stroke: base.stroke, strokeWidth: base.strokeWidth, filter: 'drop-shadow(0 0 0 transparent)' },
      { offset: 1, stroke: base.stroke, strokeWidth: base.strokeWidth, filter: 'drop-shadow(0 0 0 transparent)' }
    ], { duration: duration, delay: delay, iterations: Infinity }));
  }

  /* 상품 간 중복 노출 관계도 · 국면 변화 시간축 */
  all('.trust-graph svg').forEach(function (svg) {
    var edges = all('path.trust-edge', svg), regime = svg.querySelector('path.trust-regime');
    if (edges.length) {
      var nodes = all('circle', svg);
      edges.forEach(function (edge, index) {
        /* 두 ETF 에서 가운데로 모인다 */
        var p = edge.getAttribute('d').match(/-?[\d.]+/g);
        var tone = index ? GOLD : VIOLET;
        runner(svg, 'M' + p[0] + ' ' + p[1] + 'L' + p[2] + ' ' + p[3], tone, 2.6, index * 1.3);
        runner(svg, 'M' + p[4] + ' ' + p[5] + 'L' + p[2] + ' ' + p[3], tone, 2.6, index * 1.3);
      });
      nodes.forEach(function (node, index) { pulse(svg, node, index === 3 ? GOLD : VIOLET, 5200, [0, 0, 2000, 3300][index] || 0); });
      var layer = svg.querySelector('g.box-motion-dots');
      svg.insertBefore(layer, nodes[0]);
    }
    if (regime) {
      all('rect.trust-band', svg).forEach(function (band, index) {
        keep(svg, band.animate([
          { offset: 0, fillOpacity: 1, filter: 'brightness(1)' }, { offset: .1, fillOpacity: 1, filter: 'brightness(2.1)' },
          { offset: .28, fillOpacity: 1, filter: 'brightness(2.1)' }, { offset: .38, fillOpacity: 1, filter: 'brightness(1)' }, { offset: 1, fillOpacity: 1, filter: 'brightness(1)' }
        ], { duration: 7000, delay: index * 2200, iterations: Infinity }));
      });
      runner(svg, regime.getAttribute('d'), LIGHT, 7, 0, 6);
      runner(svg, 'M25 190H445', GOLD, 7, 0, 3.5);
    }
  });

  /* 여러 조건을 함께 보는 방식: 조건 도형이 숨 쉬듯 커졌다 작아지고 탐색선이 다섯 조건을 차례로 지난다 */
  all('.radar-svg').forEach(function (svg) {
    var shape = svg.querySelector('.radar-shape');
    var time = { duration: 4200, iterations: Infinity, easing: 'ease-in-out', direction: 'alternate' };
    if (shape) keep(svg, shape.animate([{ opacity: 1, transform: 'scale(.8)' }, { opacity: 1, transform: 'scale(1.06)' }], time));
    all('circle', svg).forEach(function (dot) {
      var x = 100 - dot.getAttribute('cx'), y = 100 - dot.getAttribute('cy');
      keep(svg, dot.animate([{ transform: 'translate(' + x * .2 + 'px,' + y * .2 + 'px)' }, { transform: 'translate(' + x * -.06 + 'px,' + y * -.06 + 'px)' }], time));
    });
    var sweep = svgNode('g', { 'aria-hidden': 'true' }, svg);
    svgNode('path', { d: 'M100 100L100 20A80 80 0 0 0 53 35.3Z', fill: GOLD, opacity: '.16' }, sweep);
    svgNode('line', { x1: 100, y1: 100, x2: 100, y2: 20, stroke: LIGHT, 'stroke-width': 1.4 }, sweep);
    sweep.style.transformOrigin = '100px 100px';
    keep(svg, sweep.animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }], { duration: 7500, iterations: Infinity }));
    all('.radar-label', svg).forEach(function (label, index) {
      var base = getComputedStyle(label).fill;
      keep(svg, label.animate([{ offset: 0, fill: LIGHT }, { offset: .16, fill: base }, { offset: .9, fill: base }, { offset: 1, fill: LIGHT }],
        { duration: 7500, delay: [0, 1500, 3000, 4500, 6000][index], iterations: Infinity, fill: 'none' }));
    });
  });

  /* 진단 결과 예시 카드: 막대가 0에서 다시 차오르고 숫자가 함께 센다 */
  all('.gauge').forEach(function (gauge) {
    var fill = gauge.querySelector('.gauge-fill'), number = gauge.querySelector('.gauge-label b');
    if (!fill) return;
    var width = (fill.getBoundingClientRect().width / fill.parentNode.getBoundingClientRect().width * 100).toFixed(1) + '%';
    var bar = keep(gauge, fill.animate([
      { offset: 0, width: '0%', easing: 'cubic-bezier(.16,1,.3,1)' }, { offset: .32, width: width }, { offset: .94, width: width, opacity: 1 }, { offset: 1, width: width, opacity: 0 }
    ], { duration: 5200, iterations: Infinity }));
    var final = number && number.textContent.trim(), match = final && final.match(/^(\d+)%$/);
    if (!match || number.classList.contains('count-num')) return;
    number.setAttribute('aria-label', final);
    (function tick() {
      if (bar.playState === 'running') {
        var t = Math.min((bar.effect.getComputedTiming().progress || 0) / .32, 1);
        var text = Math.round(match[1] * (1 - Math.pow(1 - t, 3))) + '%';
        if (number.textContent !== text) number.textContent = text;
      }
      requestAnimationFrame(tick);
    })();
  });

  /* 추천 이력 시간축: 점이 선을 따라 지나간다 */
  all('.tl-track').forEach(function (track) {
    var dot = document.createElement('i');
    dot.setAttribute('aria-hidden', 'true');
    dot.style.cssText = 'position:absolute;top:-4px;left:0;width:10px;height:10px;margin-left:-5px;border-radius:50%;background:' + LIGHT + ';box-shadow:0 0 12px ' + GOLD + ';z-index:1';
    track.appendChild(dot);
    keep(track, dot.animate([{ left: '0%', opacity: 0 }, { offset: .06, opacity: 1 }, { offset: .94, opacity: 1 }, { left: '100%', opacity: 0 }], { duration: 6000, iterations: Infinity }));
  });
  shine('.tl-point b', LIGHT, 1500);

  var zone = function (el) { return el.closest('.insurance-zone,.violet,.v,.violetline,.intro.insurance') ? VIOLET : GOLD; };

  relay('.hero-diagram-row', GOLD, { slot: 1500 });
  relay('.service-status-grid article', function (el) { return el.querySelector('.planned') ? VIOLET : GOLD; }, { slot: 1600 });
  relay('.signal-card', zone, { slot: 1400 });
  relay('.action-ticket', zone, { slot: 1400 });
  relay('.cell', zone, { flat: true, slot: 1400 });
  relay('.dc-card', function (el) { return el.classList.contains('violet') ? VIOLET : GOLD; }, { slot: 1900 });
  relay('.dc-example', GOLD, { slot: 1500 });
  relay('.dc-tech article', VIOLET, { slot: 1500 });
  relay('.dc-guard', GOLD, { flat: true, slot: 1700 });
  relay('.dc-promise', VIOLET, { flat: true, slot: 1700 });
  relay('.trust-source-sheet,.trust-source-aside', GOLD, { flat: true, slot: 1800 });
  relay('.trust-graph', zone, { flat: true, slot: 2200 });
  relay('.trust-evidence-grid article', GOLD, { slot: 1500 });
  relay('.radar-feature', GOLD, { flat: true, slot: 1800 });
  relay('.feature-divider', GOLD, { flat: true, slot: 1700 });
  relay('.follow-num', GOLD, { slot: 1200 });
  relay('.mini-chip', zone, { slot: 1200 });
  relay('.stat', GOLD, { flat: true, slot: 1500 });
  relay('.vision-card', function (el) { return el.previousElementSibling ? VIOLET : GOLD; }, { slot: 1900 });
  relay('.contact-path', zone, { slot: 1900 });
  relay('.insurance-mission', VIOLET, { flat: true, slot: 1700 });
  relay('.insurance-proof article', VIOLET, { slot: 1500 });
  relay('.insurance-cost', VIOLET, { flat: true, slot: 1700 });
  relay('.insurance-roadmap article', VIOLET, { slot: 1900 });
  relay('.status-chips .chip', function (el) { return el.classList.contains('dup') ? RED : VIOLET; }, { slot: 1300 });
  relay('.card-badge.warn', RED, { flat: true, slot: 1100 });
  relay('.bubble', zone, { slot: 1900 });
  relay('.data-chip', zone, { slot: 1200 });
  relay('.roadmap-pill', VIOLET, { flat: true, slot: 1200 });
  relay('.panel', function (el) { return el.classList.contains('violetline') ? VIOLET : GOLD; }, { slot: 1500 });
  relay('.fact-row div', zone, { slot: 1300 });
  relay('.guide-card', function (el) { return /보험|insurance/i.test(el.querySelector('.guide-tag') ? el.querySelector('.guide-tag').textContent : '') ? VIOLET : GOLD; }, { slot: 1300, max: 4 });
  relay('.guide-cta', GOLD, { flat: true, slot: 1700 });

  /* 네 단계가 선 위의 점을 따라 차례로 켜진다 */
  all('.chain-steps').forEach(function (steps) {
    all('.chain-step', steps).forEach(function (step, index, list) {
      [step.querySelector('.chain-dot'), step.querySelector('.chain-card')].forEach(function (el) {
        if (!el) return;
        var base = getComputedStyle(el).borderTopColor, n = list.length;
        keep(el, el.animate([
          { offset: 0, borderColor: base, translate: '0 0', boxShadow: '0 0 0 transparent' },
          { offset: .3 / n, borderColor: VIOLET, translate: '0 -5px', boxShadow: '0 0 24px ' + VIOLET + '66' },
          { offset: .9 / n, borderColor: VIOLET, translate: '0 -5px', boxShadow: '0 0 24px ' + VIOLET + '66' },
          { offset: 1.3 / n, borderColor: base, translate: '0 0', boxShadow: '0 0 0 transparent' },
          { offset: 1, borderColor: base, translate: '0 0', boxShadow: '0 0 0 transparent' }
        ], { duration: 1300 * n, delay: 1300 * index, iterations: Infinity }));
      });
    });
  });

  /* 판단 엔진 원이 은은하게 빛난다 */
  all('.engine-orb,.mini-orb').forEach(function (orb) {
    var tone = zone(orb), base = getComputedStyle(orb).boxShadow;
    keep(orb, orb.animate([{ boxShadow: base }, { boxShadow: '0 0 110px ' + tone + '59, inset 0 0 60px ' + tone + '38' }],
      { duration: 2400, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' }));
  });
  all('.mini-arrow-wrap svg').forEach(function (arrow) {
    keep(arrow, arrow.animate([{ translate: '-6px 0', opacity: .45 }, { translate: '6px 0', opacity: 1 }], { duration: 900, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' }));
  });

  shine('.card-steps .step', LIGHT, 1300);
  shine('.trust-model-row span', LIGHT, 1300);
  shine('.trust-model-row h3', GOLD, 1300);
  shine('.trust-source-row strong', GOLD, 1300);
  shine('.follow-item h3', GOLD, 1200);
  shine('.checklist .k', LIGHT, 1300);
  shine('.axis td:first-child', LIGHT, 1300);
  shine('.radar-legend span', LIGHT, 1300);

  plays.forEach(function (list, target) { observer.observe(target); });
})();
