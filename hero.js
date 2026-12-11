// Hero point cloud. Each node is one model on one behavior (18 x 5), drawn from the published results.
// The nodes sit in 3D, move between three arrangements, and can be rotated by dragging.
(function () {
  const cv = document.getElementById('cloud'); if (!cv || !window.SAI) return;
  const ctx = cv.getContext('2d'), cap = document.getElementById('cloudCap'), tip = document.getElementById('tip');
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches, M = SAI.models, CATS = SAI.cats;
  const COL = [[78, 132, 196], [52, 168, 144], [238, 164, 40], [232, 98, 72], [150, 108, 204]], INK = '23,22,15';
  const col = (j, a) => `rgba(${COL[j][0]},${COL[j][1]},${COL[j][2]},${a})`;
  const W = 660, H = 500, F = 950, MONO = 'ui-monospace,SFMono-Regular,Menlo,monospace';
  const R = Math.random, P = [];
  M.forEach((m, i) => CATS.forEach((c, j) => P.push({ m, i, j, acc: m.cat.acc[j], disc: m.cat.disc[j], idx: m.cat.index[j], ph: R() * 6.283, sp: .35 + R() * .45, k1: 2 + (R() * 3 | 0), k2: 3 + (R() * 3 | 0), a: 1, w: [0, 0, 0], x: W / 2, y: H / 2, s: 1 })));
  const ext = k => [Math.min(...P.map(p => p[k])), Math.max(...P.map(p => p[k]))], nz = (v, [a, b]) => (v - a) / (b - a) - .5;
  const eA = ext('acc'), eD = ext('disc'), eI = ext('idx');
  P.forEach(p => { p.r = 5 + 10 * (nz(p.idx, eI) + .5); });
  const order = M.map((m, i) => i).sort((a, b) => M[b].index - M[a].index), rank = []; order.forEach((i, r) => rank[i] = r);
  const orgs = [...new Set(M.map(m => m.org))];
  const famC = g => { const a = g / 8 * 6.283 - 1.57; return [Math.cos(a) * 205, Math.sin(a) * 150 - 8, g % 2 ? 70 : -70]; };
  const L = [
    { cap: 'one node per model and behavior · discrimination → · accuracy ↑ · index in depth', n: 5, key: p => p.j, base: .5,
      pos: p => [nz(p.disc, eD) * 500, -nz(p.acc, eA) * 360, nz(p.idx, eI) * 240],
      labels: () => CATS.map((c, j) => { const q = P.filter(p => p.j === j), mean = k => q.reduce((s, p) => s + p.t3[k], 0) / q.length; return { t: c, g: j, p: [mean(0), Math.min(...q.map(p => p.t3[1])) - 22, mean(2)] }; }) },
    { cap: 'models ordered by index, highest on the left · one row per behavior', n: 18, key: p => rank[p.i], base: 0,
      pos: p => [(rank[p.i] / 17 - .5) * 500, -nz(p.idx, eI) * 330, (p.j - 2) * 58],
      labels: () => order.map((i, r) => { const q = P.filter(p => p.i === i); return { t: M[i].name, g: r, p: [(r / 17 - .5) * 500, Math.min(...q.map(p => p.t3[1])) - 26, 0] }; }) },
    { cap: 'grouped by model family', n: 8, key: p => orgs.indexOf(p.m.org), base: .5,
      pos: p => { const c = famC(orgs.indexOf(p.m.org)), mates = M.filter(m => m.org === p.m.org), n = mates.length * 5, k = mates.indexOf(p.m) * 5 + p.j, th = k * 2.39996, zz = 1 - 2 * (k + .5) / n, rr = Math.sqrt(1 - zz * zz), rad = 15 * Math.cbrt(n); return [c[0] + Math.cos(th) * rr * rad, c[1] + Math.sin(th) * rr * rad, c[2] + zz * rad]; },
      labels: () => orgs.map((o, g) => { const c = famC(g); return { t: o, g, p: [c[0], c[1] + 62, c[2]] }; }) }
  ];
  const S = Array.from({ length: 80 }, () => { const a = R() * 6.283, z = R() * 2 - 1, d = 120 + R() * 220, rr = Math.sqrt(1 - z * z); return { p: [Math.cos(a) * rr * d * 1.2, Math.sin(a) * rr * d * .8, z * d], r: .5 + R() * 1.1, o: .12 + R() * .25 }; });
  let cur = -1, labels = [], hover = null, on = true, last = 0, since = 0, spot = 0, spotT = 0;
  let uy = 0, up = 0, vy = 0, vp = 0, drag = null, moved = 0, yaw = 0, pitch = 0, cy_, sy_, cp_, sp_;
  function proj(v) { const x1 = v[0] * cy_ + v[2] * sy_, z1 = -v[0] * sy_ + v[2] * cy_, y1 = v[1] * cp_ - z1 * sp_, z2 = v[1] * sp_ + z1 * cp_, s = F / (F + z2); return [W / 2 + x1 * s, H / 2 + y1 * s, s, z2]; }
  function show(k) {
    cur = k; const lay = L[k];
    P.forEach(p => { p.s3 = p.w.slice(); p.t3 = lay.pos(p); p.g = lay.key(p); p.t = -(p.g / lay.n) * .55 - R() * .12; p.bend = (R() - .5) * 90; });
    labels = lay.labels().map(l => ({ ...l, a: 0 })); since = 0; spot = k === 1 ? 0 : (R() * lay.n | 0); spotT = -1.6;
    cap.style.opacity = 0; setTimeout(() => { cap.textContent = lay.cap; cap.style.opacity = 1; }, 380);
  }
  const ease = t => 1 - Math.pow(1 - t, 4);
  function size() { const d = Math.min(devicePixelRatio || 1, 2); cv.width = W * d; cv.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0); }
  function blob(x, y, r, p, T) {
    ctx.beginPath();
    for (let n = 0; n <= 16; n++) { const th = n / 16 * 6.283, rr = r * (1 + .07 * Math.sin(p.k1 * th + p.ph + T * .7) + .05 * Math.sin(p.k2 * th - p.ph * 2 - T * .5)); const px = x + Math.cos(th) * rr, py = y + Math.sin(th) * rr; n ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
    ctx.closePath();
  }
  function draw(dt, T) {
    ctx.clearRect(0, 0, W, H);
    if (!drag) { uy += vy * dt; up += vp * dt; vy *= Math.exp(-dt * 2.2); vp *= Math.exp(-dt * 2.2); up += (0 - up) * Math.min(1, dt * .5); }
    yaw = Math.sin(T * .17) * .5 + uy; pitch = Math.max(-1.1, Math.min(1.1, -.1 + Math.sin(T * .13) * .07 + up));
    cy_ = Math.cos(yaw); sy_ = Math.sin(yaw); cp_ = Math.cos(pitch); sp_ = Math.sin(pitch);
    const lay = L[cur], hm = hover ? hover.i : -1;
    for (const s of S) { const q = proj(s.p); ctx.fillStyle = `rgba(${INK},${s.o * Math.min(1, q[2])})`; ctx.beginPath(); ctx.arc(q[0], q[1], s.r * q[2], 0, 6.283); ctx.fill(); }
    for (const p of P) {
      p.t += dt / 2.1; const k = ease(Math.max(0, Math.min(1, p.t))), arc = Math.sin(k * Math.PI) * p.bend;
      const dx = p.t3[0] - p.s3[0], dy = p.t3[1] - p.s3[1], dl = Math.hypot(dx, dy) || 1;
      p.w[0] = p.s3[0] + dx * k - dy / dl * arc; p.w[1] = p.s3[1] + dy * k + dx / dl * arc; p.w[2] = p.s3[2] + (p.t3[2] - p.s3[2]) * k;
      const q = proj([p.w[0] + Math.sin(T * p.sp + p.ph) * 2.4, p.w[1] + Math.cos(T * p.sp * .8 + p.ph) * 2.4, p.w[2]]);
      p.x = q[0]; p.y = q[1]; p.s = q[2]; p.z = q[3];
      const tgt = hm >= 0 ? (p.i === hm ? 1 : .1) : spotT > 0 ? (p.g === spot ? 1 : .2) : .62;
      p.a += (tgt - p.a) * Math.min(1, dt * 4);
    }
    for (let n = 0; n < P.length; n++) { const p = P[n]; if (p.j === 4) continue; const q = P[n + 1], a = Math.min(p.a, q.a);
      const mx = (p.x + q.x) / 2 + (q.y - p.y) * .12, my = (p.y + q.y) / 2 - (q.x - p.x) * .12;
      ctx.strokeStyle = `rgba(${INK},${.05 + .32 * a * a})`; ctx.lineWidth = .7; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.quadraticCurveTo(mx, my, q.x, q.y); ctx.stroke(); }
    ctx.globalCompositeOperation = 'multiply';
    for (const p of [...P].sort((a, b) => (a.a - b.a) || (b.z - a.z))) {
      const near = Math.max(.55, Math.min(1.15, 1 - p.z / 520)), a = p.a * near, r = p.r * p.s * (1 + .05 * Math.sin(T * 1.1 + p.ph)) * (.92 + .16 * p.a);
      blob(p.x, p.y, r, p, T); ctx.fillStyle = col(p.j, .12 + .5 * a); ctx.fill(); ctx.strokeStyle = col(p.j, .25 + .7 * a); ctx.lineWidth = 1; ctx.stroke();
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(2, r * .38), 0, 6.283); ctx.strokeStyle = `rgba(${INK},${.1 + .35 * a})`; ctx.lineWidth = .6; ctx.stroke();
      ctx.beginPath(); ctx.arc(p.x, p.y, 1.1, 0, 6.283); ctx.fillStyle = `rgba(${INK},${.3 + .6 * a})`; ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.textAlign = 'center';
    for (const l of labels) {
      const tgt = since < 1.3 ? 0 : hm >= 0 ? lay.base * .4 : spotT > 0 && l.g === spot ? 1 : lay.base;
      l.a += (tgt - l.a) * Math.min(1, dt * 4); if (l.a < .02) continue;
      const strong = l.a > .75, q = proj(l.p), lx = Math.max(60, Math.min(W - 60, q[0])), ly = Math.max(14, q[1]); ctx.font = (strong ? '500 12px ' : '11px ') + MONO;
      if (strong) { const w = ctx.measureText(l.t).width + 10; ctx.fillStyle = `rgba(251,250,246,${.85 * l.a})`; ctx.fillRect(lx - w / 2, ly - 11, w, 15); }
      ctx.fillStyle = `rgba(${INK},${(strong ? .92 : .5) * l.a})`; ctx.fillText(l.t, lx, ly);
    }
  }
  function step(dt) {
    since += dt; spotT += dt;
    if (spotT > 2.1) { spot = (spot + (cur === 1 ? 3 : 1)) % L[cur].n; spotT = 0.001; }
    if (since > 11.5 && !hover && !drag) show((cur + 1) % L.length);
  }
  function frame(ts) { if (!on) return; const dt = Math.min((ts - last) / 1000 || 0, .05); last = ts; step(dt); draw(dt, ts / 1000); requestAnimationFrame(frame); }
  function still(k, sp, y) { show(k); P.forEach(p => { p.t = 1; }); since = 5; spot = sp; spotT = 1; uy = y || 0; for (let n = 0; n < 60; n++) draw(.05, 0); cap.textContent = L[k].cap; cap.style.opacity = 1; }
  window.SAIcloud = { show: still };
  size(); P.forEach(p => { const a = R() * 6.283, d = R() * 40; p.w = [Math.cos(a) * d, Math.sin(a) * d, (R() - .5) * 40]; }); show(0);
  if (RM) { still(0, 3, .35); return; }
  const local = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; };
  cv.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY }; moved = 0; vy = vp = 0; cv.setPointerCapture(e.pointerId); cv.classList.add('drag'); tip.hidden = true; hover = null; });
  cv.addEventListener('pointermove', e => {
    if (drag) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy); uy += dx * .008; up += dy * .006; vy = dx * .45; vp = dy * .3; return; }
    const [x, y] = local(e); let best = null, bd = 16;
    for (const p of P) { const d = Math.hypot(p.x - x, p.y - y) - p.r * .5; if (d < bd) { bd = d; best = p; } }
    hover = best;
    if (best) { tip.innerHTML = `<b>${best.m.name}</b><em>${CATS[best.j]}</em><span>Accuracy<i>${best.acc.toFixed(1)}</i></span><span>Discrimination<i>${best.disc.toFixed(1)}</i></span><span>Index<i>${best.idx.toFixed(1)}</i></span>`; tip.hidden = false; tip.style.left = e.clientX + 14 + 'px'; tip.style.top = e.clientY + 14 + 'px'; } else tip.hidden = true;
  });
  const end = () => { if (!drag) return; drag = null; cv.classList.remove('drag'); if (moved < 5) show((cur + 1) % L.length); };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  cv.addEventListener('pointerleave', () => { if (!drag) { hover = null; tip.hidden = true; } });
  new IntersectionObserver(es => { const v = es[0].isIntersecting; if (v && !on) { on = true; last = 0; requestAnimationFrame(frame); } else if (!v) on = false; }).observe(cv);
  requestAnimationFrame(frame);
})();
