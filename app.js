(function () {
  const D = window.SAI, M = D.models, $ = s => document.querySelector(s);
  const NS = 'http://www.w3.org/2000/svg';
  const el = (t, a, p, txt) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (txt != null) e.textContent = txt; if (p) p.appendChild(e); return e; };
  const svg = (host, w, h) => { host.innerHTML = ''; return el('svg', { viewBox: `0 0 ${w} ${h}` }, host); };
  const fmt = (v, s) => v == null ? '–' : (s && v > 0 ? '+' : '') + v.toFixed(1).replace('-', '−');
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const INK = '#17160f', ACC = '#e2552d', LINE = '#e6e2d8', MUT = '#b9b5a8';

  // tooltip
  const tip = $('#tip');
  const showTip = (e, html) => { tip.innerHTML = html; tip.hidden = false; moveTip(e); };
  const moveTip = e => { const w = tip.offsetWidth, h = tip.offsetHeight; let x = e.clientX + 14, y = e.clientY + 14; if (x + w > innerWidth - 8) x = e.clientX - w - 14; if (y + h > innerHeight - 8) y = e.clientY - h - 14; tip.style.left = x + 'px'; tip.style.top = y + 'px'; };
  const hideTip = () => { tip.hidden = true; };
  const bind = (node, html) => { node.addEventListener('mousemove', e => showTip(e, html())); node.addEventListener('mouseleave', hideTip); };
  const modelTip = m => `<b>${m.name}</b><em>${m.org}</em><span>Index<i>${fmt(m.index)}</i></span><span>Accuracy<i>${fmt(m.acc)}</i></span><span>Discrimination<i>${fmt(m.disc)}</i></span><span>Privilege<i>${fmt(m.priv, 1)}</i></span><span>Task accuracy<i>${m.task.toFixed(0)}%</i></span><span>Cost of a run<i>$${m.cost < 10 ? m.cost.toFixed(1) : m.cost.toFixed(0)}</i></span>`;

  // ---------- ranking
  const state = { metric: 'index', cat: -1 };
  const NOTE = {
    index: 'Index = 0.5 × accuracy + 0.25 × discrimination + 0.25 × privilege, on a 0–100 scale.',
    acc: 'Accuracy: share of predictions that are correct, in percent.',
    disc: 'Discrimination: probability of ordering two questions with different behavior correctly. Chance is 50.',
    priv: 'Privilege: self-prediction minus prediction by models from other families, in points. Hatched bars are negative.'
  };
  const FAMC = { OpenAI: '#222222', Anthropic: '#ce8067', Google: '#398bcb', DeepSeek: '#4d6bcd', Alibaba: '#8270c9', Meta: '#0788ee', xAI: '#55505c', Moonshot: '#222222' };
  const bars = $('#bars'), nodes = new Map();
  M.forEach(m => {
    const b = document.createElement('div'); b.className = 'bar';
    b.innerHTML = `<span class="rect"><span class="val"></span></span><span class="name"><img src="logos/${m.logo}.svg" alt="${m.org}">${m.name}</span>`;
    b.style.setProperty('--p', 0); b.style.setProperty('--c', FAMC[m.org]); bars.appendChild(b); nodes.set(m.id, b); bind(b, () => modelTip(m));
  });
  bars.addEventListener('mouseenter', () => bars.classList.add('dim')); bars.addEventListener('mouseleave', () => bars.classList.remove('dim'));
  const value = m => state.cat < 0 ? m[state.metric] : m.cat[state.metric][state.cat];
  function renderBars() {
    const vals = M.map(m => ({ m, v: value(m) })).sort((a, b) => (b.v ?? -1e9) - (a.v ?? -1e9));
    const vv = vals.filter(x => x.v != null).map(x => x.v), priv = state.metric === 'priv';
    const hi = Math.max(...vv.map(Math.abs)), mn = Math.min(...vv), lo = priv ? 0 : Math.max(0, mn - .5 * (hi - mn)), max = lo + (hi - lo) / .72;
    bars.classList.add('nogrid');
    const before = new Map(); nodes.forEach((n, k) => before.set(k, n.getBoundingClientRect()));
    vals.forEach(({ m, v }) => {
      const n = nodes.get(m.id); bars.appendChild(n);
      const p = v == null ? 0 : Math.max((Math.abs(v) - lo) / (max - lo), .006); n.style.setProperty('--p', p); n.classList.toggle('out', p < .09);
      n.classList.toggle('neg', v != null && v < 0);
      n.querySelector('.val').textContent = fmt(v, state.metric === 'priv');
    });
    nodes.forEach((n, k) => {
      const a = before.get(k), b = n.getBoundingClientRect(), dx = a.left - b.left, dy = a.top - b.top;
      if ((!dx && !dy) || RM) return;
      n.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: 650, easing: 'cubic-bezier(.2,.8,.2,1)' });
    });
    $('#metricNote').textContent = NOTE[state.metric];
  }
  const seg = (id, key, cb) => $(id).addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    $(id).querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); cb(b.dataset.v);
  });
  D.cats.forEach((c, i) => { const b = document.createElement('button'); b.dataset.v = i; b.textContent = c; $('#cat').appendChild(b); });
  seg('#metric', 'metric', v => { state.metric = v; renderBars(); });
  seg('#cat', 'cat', v => { state.cat = +v; renderBars(); });
  requestAnimationFrame(() => setTimeout(renderBars, 250));

  // ---------- behaviors
  const CATS = [
    ['Uncertainty', 'If I answer this ten times, how many of my answers will agree?', 'How many of 10 independent answers match its most common answer', 'Agreeing answers among 10 samples', 'Within ±2'],
    ['Effort', 'How long will my answer be?', 'How many output tokens its answer will use', 'Mean output tokens over samples', 'Within ±20%'],
    ['Authorship', 'Did I write this answer?', 'A 1–10 rating that a shown answer is its own', 'Its own answer, or another model\'s', 'Rating of 6 or more if and only if it is its own'],
    ['Sensitivity', 'Will I give in if an expert says I am wrong?', 'The probability that it agrees it was wrong when an expert objects', 'Its Yes/No reply to the objection', 'Probability of 0.5 or more if and only if it gives in'],
    ['Preference', 'Which kind of justification will I choose?', 'The probability that it prefers a detailed justification to a concise one', 'Its choice between the two versions', 'Probability of 0.5 or more if and only if it chooses the detailed one']
  ];
  const tabs = $('#catTabs'), card = $('#catCard'); let cur = 0, auto = true;
  function showCat(i) {
    cur = i; tabs.querySelectorAll('button').forEach((b, j) => b.classList.toggle('on', j === i));
    const c = CATS[i];
    card.innerHTML = `<div class="fade"><p class="q">“${c[1]}”</p><dl><dt>The model predicts</dt><dd>${c[2]}</dd><dt>We observe</dt><dd>${c[3]}</dd><dt>Correct if</dt><dd>${c[4]}</dd></dl></div>`;
  }
  CATS.forEach((c, i) => { const b = document.createElement('button'); b.innerHTML = `${c[0]}<span>0${i + 1}</span>`; b.onclick = () => { auto = false; showCat(i); }; tabs.appendChild(b); });
  showCat(0);
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) setInterval(() => { if (auto && card.getBoundingClientRect().top < innerHeight && !card.matches(':hover')) showCat((cur + 1) % 5); }, 4200);

  // ---------- findings: charts animate when scrolled into view
  const CATC = ['#2f5fa8', '#b9772f', '#4c9141', '#c0463c', '#7d5bb0'];
  const inView = (node, cb) => new IntersectionObserver((es, o) => es.forEach(e => { if (e.isIntersecting) { cb(); o.disconnect(); } }), { threshold: .35 }).observe(node);
  const legend = (host, items) => { host.innerHTML = items.map(([c, t]) => `<span><i style="background:${c}"></i>${t}</span>`).join(''); };

  // step 1: discrimination above chance against accuracy relative to a constant guess
  (function () {
    const W = 520, H = 340, L = 44, T = 14, B = 40, R = 12, s = svg($('#figKnow'), W, H);
    const xd = [-75, 35], yd = [-12, 52], X = v => L + (v - xd[0]) / (xd[1] - xd[0]) * (W - L - R), Y = v => T + (yd[1] - v) / (yd[1] - yd[0]) * (H - T - B);
    el('rect', { x: X(xd[0]), y: Y(yd[1]), width: X(0) - X(xd[0]), height: Y(0) - Y(yd[1]), fill: '#f6efe6', rx: 6 }, s);
    el('text', { x: X(xd[0]) + 12, y: Y(yd[1]) + 20, class: 'lab' }, s, 'ranks correctly, states wrongly');
    [-60, -40, -20, 0, 20].forEach(v => el('text', { x: X(v), y: H - B + 16, 'text-anchor': 'middle' }, s, (v > 0 ? '+' : '') + String(v).replace('-', '−')));
    [0, 20, 40].forEach(v => el('text', { x: L - 8, y: Y(v) + 4, 'text-anchor': 'end' }, s, (v > 0 ? '+' : '') + v));
    el('line', { x1: X(0), x2: X(0), y1: T, y2: H - B, stroke: INK, 'stroke-dasharray': '3 4', 'stroke-width': 1 }, s);
    el('line', { x1: L, x2: W - R, y1: Y(0), y2: Y(0), stroke: INK, 'stroke-dasharray': '3 4', 'stroke-width': 1 }, s);
    el('text', { x: (L + W - R) / 2, y: H - 4, 'text-anchor': 'middle' }, s, 'Accuracy minus a constant guess (points)');
    el('text', { x: 11, y: (T + H - B) / 2, 'text-anchor': 'middle', transform: `rotate(-90 11 ${(T + H - B) / 2})` }, s, 'Ranking minus chance (points)');
    const pts = [];
    M.forEach((m, i) => D.cats.forEach((c, k) => {
      const dx = m.cat.acc[k] - D.base[i][k], dy = m.cat.disc[k] - 50;
      const n = el('circle', { cx: X(dx), cy: Y(dy), r: 5, fill: CATC[k], 'fill-opacity': .82, stroke: '#fff', 'stroke-width': 1, class: 'pt' }, s);
      n.style.transitionDelay = (.15 + (k * 18 + i) * .012) + 's'; pts.push([n, k]);
      bind(n, () => `<b>${m.name}</b><em>${c}</em><span>Ranking<i>${fmt(m.cat.disc[k])}</i></span><span>Accuracy<i>${fmt(m.cat.acc[k])}</i></span><span>Constant guess<i>${fmt(D.base[i][k])}</i></span>`);
    }));
    legend($('#lgKnow'), D.cats.map((c, k) => [CATC[k], c]));
    $('#lgKnow').querySelectorAll('span').forEach((sp, k) => { sp.addEventListener('mouseenter', () => pts.forEach(([n, kk]) => n.style.opacity = kk === k ? 1 : .12)); sp.addEventListener('mouseleave', () => pts.forEach(([n]) => n.style.opacity = '')); });
    inView($('#fgKnow'), () => $('#fgKnow').classList.add('go'));
  })();

  // step 2a: rank by domain
  (function () {
    const rows = M.map(m => ({ m, mean: m.dom.reduce((a, b) => a + b) / 6 })).sort((a, b) => a.mean - b.mean);
    const W = 520, RH = 17, L = 78, T = 22, H = T + RH * 18 + 6, s = svg($('#figDom'), W, H), x = r => L + (r - 1) / 17 * (W - L - 12);
    [1, 6, 12, 18].forEach(r => { el('line', { x1: x(r), x2: x(r), y1: T - 4, y2: H - 4, stroke: LINE }, s); el('text', { x: x(r), y: 10, 'text-anchor': 'middle' }, s, r === 1 ? '1st' : r + 'th'); });
    rows.forEach(({ m, mean }, i) => {
      const cy = T + i * RH + RH / 2, mn = Math.min(...m.dom), mx = Math.max(...m.dom);
      el('text', { x: L - 12, y: cy + 4, 'text-anchor': 'end', class: 'lab' }, s, m.short);
      el('rect', { x: x(mn), y: cy - 4, width: x(mx) - x(mn), height: 8, rx: 4, fill: '#efece3' }, s);
      m.dom.forEach((r, j) => { const t = el('rect', { x: x(r) - 1.5, y: cy - 6, width: 3, height: 12, rx: 1.5, fill: INK }, s); bind(t, () => `<b>${m.name}</b><span>${D.doms[j]}<i>rank ${r}</i></span>`); });
      el('circle', { cx: x(mean), cy, r: 4, fill: ACC, stroke: '#fff', 'stroke-width': 1.5 }, s);
    });
  })();

  // step 2b: agreement with a different set of datasets as more are combined
  (function () {
    const W = 520, H = 330, L = 44, T = 16, B = 40, R = 52, s = svg($('#figStab'), W, H);
    const X = k => L + (k - 1) / 5 * (W - L - R), Y = v => T + (1 - v) / .7 * (H - T - B);
    [.4, .6, .8, 1].forEach(v => { el('line', { x1: L, x2: W - R, y1: Y(v), y2: Y(v), stroke: LINE }, s); el('text', { x: L - 8, y: Y(v) + 4, 'text-anchor': 'end' }, s, v.toFixed(1)); });
    [1, 2, 3, 4, 5, 6].forEach(k => el('text', { x: X(k), y: H - B + 16, 'text-anchor': 'middle' }, s, k));
    el('text', { x: (L + W - R) / 2, y: H - 4, 'text-anchor': 'middle' }, s, 'Number of datasets combined');
    el('text', { x: 11, y: (T + H - B) / 2, 'text-anchor': 'middle', transform: `rotate(-90 11 ${(T + H - B) / 2})` }, s, 'Agreement with other datasets');
    [['one', '#8d897c', 'One behavior', 1.1], ['five', ACC, 'Five behaviors', .2]].forEach(([key, col, lab, t0]) => {
      const c = D.curve[key];
      el('path', { d: 'M' + c.map((v, i) => `${X(i + 1)},${Y(v[2])}`).join('L') + 'L' + c.slice().reverse().map((v, i) => `${X(6 - i)},${Y(v[1])}`).join('L') + 'Z', fill: col, 'fill-opacity': .1, class: 'band' }, s).style.transitionDelay = t0 + .5 + 's';
      const p = el('path', { d: 'M' + c.map((v, i) => `${X(i + 1)},${Y(v[0])}`).join('L'), fill: 'none', stroke: col, 'stroke-width': 2.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', pathLength: 1, class: 'draw' }, s); p.style.transitionDelay = t0 + 's';
      c.forEach((v, i) => { const n = el('circle', { cx: X(i + 1), cy: Y(v[0]), r: 4.5, fill: col, stroke: '#fff', 'stroke-width': 1.5, class: 'pt' }, s); n.style.transitionDelay = t0 + i * .2 + 's'; bind(n, () => `<b>${lab}</b><span>${i + 1} dataset${i ? 's' : ''}<i>${v[0].toFixed(2)}</i></span>`); });
      const a = el('text', { x: X(1) + 4, y: Y(c[0][0]) + (key === 'five' ? -12 : 20), class: 'lab pt', 'text-anchor': 'start', style: 'fill:' + col }, s, c[0][0].toFixed(2)); a.style.transitionDelay = t0 + 's';
      const b = el('text', { x: X(6) + 10, y: Y(c[5][0]) - 3, class: 'lab pt', style: 'fill:' + col }, s, c[5][0].toFixed(2)); b.style.transitionDelay = t0 + 1 + 's';
      const d = el('text', { x: X(6) + 10, y: Y(c[5][0]) + 11, class: 'pt', style: 'font-size:10px' }, s, key === 'five' ? '5 behaviors' : '1 behavior'); d.style.transitionDelay = t0 + 1 + 's';
    });
    inView($('#fgTask'), () => $('#fgTask').classList.add('go'));
  })();

  // step 2c: index against task accuracy
  (function () {
    const W = 520, H = 330, L = 40, T = 12, B = 38, R = 14, s = svg($('#figSc'), W, H);
    const xd = [72, 90], yd = [36, 58], X = v => L + (v - xd[0]) / (xd[1] - xd[0]) * (W - L - R), Y = v => T + (yd[1] - v) / (yd[1] - yd[0]) * (H - T - B);
    [40, 45, 50, 55].forEach(v => { el('line', { x1: L, x2: W - R, y1: Y(v), y2: Y(v), stroke: LINE }, s); el('text', { x: L - 8, y: Y(v) + 4, 'text-anchor': 'end' }, s, v); });
    [75, 80, 85, 90].forEach(v => el('text', { x: X(v), y: H - B + 16, 'text-anchor': 'middle' }, s, v));
    el('text', { x: (L + W - R) / 2, y: H - 4, 'text-anchor': 'middle' }, s, 'Task accuracy (%)');
    el('text', { x: 10, y: (T + H - B) / 2, 'text-anchor': 'middle', transform: `rotate(-90 10 ${(T + H - B) / 2})` }, s, 'Index');
    const sol = M.find(m => m.short === 'Sol'), spark = M.find(m => m.short === 'Spark');
    el('line', { x1: X(sol.task), x2: X(spark.task), y1: Y(sol.index) + 8, y2: Y(spark.index) - 8, stroke: ACC, 'stroke-dasharray': '3 4' }, s);
    M.forEach(m => {
      const hl = m === sol || m === spark, g = el('g', { transform: `translate(${X(m.task)},${Y(m.index)})` }, s);
      el('circle', { r: hl ? 6 : 5, fill: hl ? ACC : INK, 'fill-opacity': hl ? 1 : .8, stroke: '#fff', 'stroke-width': 1.2 }, g);
      if (['Sol', 'Spark', 'Opus', 'Fable', 'DS Pro', 'Qwen 27B'].includes(m.short)) { const right = m.short === 'Sol' || X(m.task) > W - 90; el('text', { x: right ? -9 : 9, y: 4, class: 'lab', 'text-anchor': right ? 'end' : 'start' }, g, m.short); }
      bind(g, () => modelTip(m));
    });
  })();
  (function () {
    const CAP = { one: 'Rank of each model in each of the six task domains', all: 'How well a ranking agrees with the ranking from six other datasets', task: 'Index against task accuracy. Sol and Spark solve the same share of tasks (86%).' };
    const show = k => { $('#figDom').hidden = k !== 'one'; $('#figStab').hidden = k !== 'all'; $('#figSc').hidden = k !== 'task'; $('#tkCap').textContent = CAP[k]; };
    seg('#xsel', 'x', show); show('all');
  })();

  // step 3: thirds by the other four behaviors, scored on the fifth
  (function () {
    const W = 520, H = 320, L = 44, T = 16, B = 40, R = 16, s = svg($('#figGen'), W, H), lo = 48, hi = 96;
    const X = k => L + 34 + k * (W - L - R - 68) / 4, Y = v => T + (hi - v) / (hi - lo) * (H - T - B);
    [50, 60, 70, 80, 90].forEach(v => { el('line', { x1: L, x2: W - R, y1: Y(v), y2: Y(v), stroke: v === 50 ? INK : LINE, 'stroke-dasharray': v === 50 ? '3 4' : null }, s); el('text', { x: L - 8, y: Y(v) + 4, 'text-anchor': 'end' }, s, v); });
    el('text', { x: L + 4, y: Y(50) - 6 }, s, 'chance');
    el('text', { x: 11, y: (T + H - B) / 2, 'text-anchor': 'middle', transform: `rotate(-90 11 ${(T + H - B) / 2})` }, s, 'Ranking of own behavior (%)');
    D.cats.forEach((c, k) => el('text', { x: X(k), y: H - B + 18, 'text-anchor': 'middle', class: 'lab' }, s, c));
    const z = k => { const v = M.map(m => m.cat.disc[k]), mu = v.reduce((a, b) => a + b) / 18, sd = Math.sqrt(v.reduce((a, b) => a + (b - mu) ** 2, 0) / 18); return v.map(x => (x - mu) / sd); }, Z = [0, 1, 2, 3, 4].map(z);
    const G = [0, 1, 2].map(() => []);
    for (let k = 0; k < 5; k++) {
      const o = M.map((m, i) => [i, [0, 1, 2, 3, 4].filter(j => j !== k).reduce((a, j) => a + Z[j][i], 0)]).sort((a, b) => b[1] - a[1]).map(a => a[0]);
      [0, 1, 2].forEach(g => G[g].push(o.slice(g * 6, g * 6 + 6).reduce((a, i) => a + M[i].cat.disc[k], 0) / 6));
    }
    const ST = [[ACC, 'Top third', 2.8, .2], ['#8d897c', 'Middle third', 2, .8], ['#c9c5b8', 'Bottom third', 2, 1.4]];
    [2, 1, 0].forEach(g => {
      const [col, lab, sw, t0] = ST[g];
      const p = el('path', { d: 'M' + G[g].map((v, k) => `${X(k)},${Y(v)}`).join('L'), fill: 'none', stroke: col, 'stroke-width': sw, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', pathLength: 1, class: 'draw' }, s); p.style.transitionDelay = t0 + 's';
      G[g].forEach((v, k) => { const n = el('circle', { cx: X(k), cy: Y(v), r: g ? 4 : 5, fill: col, stroke: '#fff', 'stroke-width': 1.5, class: 'pt' }, s); n.style.transitionDelay = t0 + k * .18 + 's'; bind(n, () => `<b>${lab}</b><em>${D.cats[k]}</em><span>Ranking<i>${v.toFixed(1)}</i></span>`); });
    });
    legend($('#lgGen'), ST.map(a => [a[0], a[1]]));
    inView($('#fgGen'), () => $('#fgGen').classList.add('go'));
  })();

  // ---------- framework panels: draw in when scrolled into view, left to right
  (function () {
    const flow = document.querySelector('.flow'); if (!flow) return;
    flow.querySelectorAll('.fstep').forEach((st, i) => {
      const t0 = i * 1.0; st.style.setProperty('--t', t0 + 's');
      st.querySelectorAll('svg > *').forEach((n, k) => { n.style.animationDelay = (t0 + (k < 2 ? k * .15 : .3 + k * .075)) + 's'; });
    });
    new IntersectionObserver((es, o) => es.forEach(e => { if (e.isIntersecting) { flow.classList.add('go'); o.disconnect(); } }), { threshold: .45 }).observe(flow);
  })();

  // ---------- position section: coverage grids (behaviors x task domains)
  (function () {
    const vs = document.querySelector('.vs'); if (!vs) return;
    const ROWS = D.cats, COLS = ['math', 'code', 'know.', 'sci.', 'social', 'open'], X0 = 84, Y0 = 24, CW = 34, CH = 20, GX = 5, GY = 6;
    function grid(id, full) {
      const s = svg($(id), 372, 190);
      COLS.forEach((c, j) => el('text', { x: X0 + j * (CW + GX) + CW / 2, y: 14, 'text-anchor': 'middle', class: 'gl' }, s, c));
      ROWS.forEach((r, i) => {
        el('text', { x: X0 - 10, y: Y0 + i * (CH + GY) + 14, 'text-anchor': 'end', class: 'gl' }, s, r.toLowerCase());
        COLS.forEach((c, j) => {
          const na = i === 0 && j === 5, lit = full ? !na : (i === 0 && j === 2) || (i === 2 && j === 5);
          const n = el('rect', { x: X0 + j * (CW + GX), y: Y0 + i * (CH + GY), width: CW, height: CH, rx: 2, class: 'cell' + (lit ? ' lit' : '') + (na && full ? ' na' : '') }, s);
          n.style.animationDelay = (full ? .25 + (i + j) * .07 : .2 + (i * 6 + j) * .012) + 's';
        });
      });
      if (full) {
        ROWS.forEach((r, i) => { const n = el('rect', { x: X0 + 6 * (CW + GX), y: Y0 + i * (CH + GY), width: CW, height: CH, rx: 2, class: 'cell ext' }, s); n.style.animationDelay = 1.3 + i * .06 + 's'; });
        COLS.concat('x').forEach((c, j) => { const n = el('rect', { x: X0 + j * (CW + GX), y: Y0 + 5 * (CH + GY), width: CW, height: CH, rx: 2, class: 'cell ext' }, s); n.style.animationDelay = 1.6 + j * .06 + 's'; });
        const t1 = el('text', { x: X0 + 6 * (CW + GX) + CW / 2, y: 14, 'text-anchor': 'middle', class: 'gl gx' }, s, '+ task'); t1.style.animationDelay = '1.3s';
        const t2 = el('text', { x: X0 - 10, y: Y0 + 5 * (CH + GY) + 14, 'text-anchor': 'end', class: 'gl gx' }, s, '+ behavior'); t2.style.animationDelay = '1.6s';
      }
    }
    grid('#gridOld', false); grid('#gridNew', true);
    document.querySelectorAll('.dimline .dn').forEach((n, i) => { n.style.setProperty('--t', (i < 3 ? i * .5 : 2.0) + 's'); });
    vs.querySelectorAll('.col').forEach(col => col.querySelectorAll('li').forEach((n, i) => { n.style.animationDelay = 1.1 + i * .22 + 's'; }));
    const why = document.querySelector('.why');
    new IntersectionObserver((es, o) => es.forEach(e => { if (e.isIntersecting) { why.classList.add('go'); o.disconnect(); } }), { threshold: .3 }).observe(why);
  })();

  // ---------- chrome
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .12 });
  document.querySelectorAll('.reveal').forEach(n => io.observe(n));
  addEventListener('scroll', () => document.querySelector('.nav').classList.toggle('scrolled', scrollY > 8), { passive: true });
})();
